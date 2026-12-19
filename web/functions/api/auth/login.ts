import {
  err,
  handleOptions,
  json,
  nowIso,
  serializeProfile,
  sha256Hex,
  signSessionToken,
  verifyPassword,
  type AppRole,
  type PagesContext,
} from '../_lib';

export async function onRequestOptions(): Promise<Response> {
  return handleOptions();
}

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const body = (await context.request.json()) as {
      username?: string;
      email?: string;
      password?: string;
      remember?: boolean;
    };
    const rawIdentifier = String(body?.username || body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    if (!rawIdentifier || !password) {
      return err('Username and password are required.', 400);
    }

    const ip = context.request.headers.get('CF-Connecting-IP') || 'unknown';
    const rateKey = await sha256Hex(`${ip}:${rawIdentifier}`);
    const nowMs = Date.now();
    const now = nowIso();

    try {
      const rl = await context.env.DB.prepare('SELECT attempts, window_start, blocked_until FROM login_rate_limits WHERE ip_key = ?')
        .bind(rateKey)
        .first<{ attempts: number; window_start: string; blocked_until: string | null }>();
      if (rl?.blocked_until && new Date(rl.blocked_until).getTime() > nowMs) {
        return err('Too many failed login attempts. Please try again in 15 minutes.', 429);
      }
    } catch {
      // ignore if rate limit table not yet migrated
    }

    const baseUser = rawIdentifier.includes('@') ? rawIdentifier.split('@')[0] : rawIdentifier;
    const nasaEmail = `${baseUser}@nasa.local`;
    const legacyEmail = `${baseUser}@humerapro.local`;

    const row = await context.env.DB.prepare(
      `SELECT id, email, full_name, role, parent_id, is_active, blocked_reason, blocked_by, blocked_at, cascade_blocked_by, must_change_password, password_hash, password_salt, created_at, updated_at
       FROM profiles
       WHERE lower(email) = ? OR lower(email) = ? OR lower(email) = ?
       LIMIT 1`,
    )
      .bind(rawIdentifier, nasaEmail, legacyEmail)
      .first<{
        id: string;
        email: string;
        full_name: string;
        role: AppRole;
        parent_id: string | null;
        is_active: number;
        blocked_reason: string | null;
        blocked_by: string | null;
        blocked_at: string | null;
        cascade_blocked_by: string | null;
        must_change_password?: number;
        password_hash: string;
        password_salt: string;
        created_at: string;
        updated_at: string;
      }>();

    const recordFailure = async () => {
      try {
        const cur = await context.env.DB.prepare('SELECT attempts, window_start FROM login_rate_limits WHERE ip_key = ?')
          .bind(rateKey)
          .first<{ attempts: number; window_start: string }>();
        const expiredWindow = !cur || nowMs - new Date(cur.window_start).getTime() > WINDOW_MS;
        const nextAttempts = expiredWindow ? 1 : cur.attempts + 1;
        const windowStart = expiredWindow ? now : cur.window_start;
        const blockedUntil = nextAttempts >= MAX_ATTEMPTS ? new Date(nowMs + WINDOW_MS).toISOString() : null;
        await context.env.DB.prepare(
          `INSERT INTO login_rate_limits (ip_key, attempts, window_start, blocked_until)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(ip_key) DO UPDATE SET attempts = excluded.attempts, window_start = excluded.window_start, blocked_until = excluded.blocked_until`,
        )
          .bind(rateKey, nextAttempts, windowStart, blockedUntil)
          .run();
      } catch {
        // ignore rate limit write errors
      }
    };

    if (!row) {
      await recordFailure();
      return err('Invalid username or password.', 401);
    }

    const valid = await verifyPassword(password, row.password_hash, row.password_salt);
    if (!valid) {
      await recordFailure();
      return err('Invalid username or password.', 401);
    }

    if (!row.is_active) {
      const reason = (row.blocked_reason || '').trim();
      return err(reason ? `Account blocked: ${reason}` : 'Your account has been blocked. Contact your administrator.', 403);
    }

    try {
      await context.env.DB.prepare('DELETE FROM login_rate_limits WHERE ip_key = ?').bind(rateKey).run();
    } catch {
      // ignore
    }

    const sid = crypto.randomUUID();
    const ttlMs = body.remember === false ? 1000 * 60 * 60 * 12 : 1000 * 60 * 60 * 24 * 14;
    const exp = Date.now() + ttlMs;
    const expiresAt = new Date(exp).toISOString();

    const token = await signSessionToken({ sid, uid: row.id, role: row.role, exp }, context.env);
    const tokenHash = await sha256Hex(token);

    await context.env.DB.prepare('INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(sid, row.id, tokenHash, expiresAt, now)
      .run();

    const profile = serializeProfile(row);
    const maxAge = Math.floor(ttlMs / 1000);
    const cookie = `nasa_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${maxAge}`;

    return json(
      {
        token,
        expires_at: expiresAt,
        user: { id: profile.id, email: profile.email, role: profile.role },
        profile,
      },
      200,
      { 'Set-Cookie': cookie },
    );
  } catch (e) {
    return err((e as Error).message || 'Login failed.', 500);
  }
}
