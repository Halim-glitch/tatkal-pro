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

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const body = (await context.request.json()) as { email?: string; password?: string; remember?: boolean };
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    if (!email || !password) {
      return err('Email and password are required.', 400);
    }

    const row = await context.env.DB.prepare(
      'SELECT id, email, full_name, role, parent_id, is_active, blocked_reason, blocked_by, blocked_at, cascade_blocked_by, password_hash, password_salt, created_at, updated_at FROM profiles WHERE lower(email) = ?',
    )
      .bind(email)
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
        password_hash: string;
        password_salt: string;
        created_at: string;
        updated_at: string;
      }>();

    if (!row) {
      return err('Invalid email or password.', 401);
    }

    const valid = await verifyPassword(password, row.password_hash, row.password_salt);
    if (!valid) {
      return err('Invalid email or password.', 401);
    }

    if (!row.is_active) {
      const reason = (row.blocked_reason || '').trim();
      return err(reason ? `Account blocked: ${reason}` : 'Your account has been blocked. Contact your administrator.', 403);
    }

    const sid = crypto.randomUUID();
    const ttlMs = body.remember === false ? 1000 * 60 * 60 * 12 : 1000 * 60 * 60 * 24 * 14;
    const exp = Date.now() + ttlMs;
    const expiresAt = new Date(exp).toISOString();

    const token = await signSessionToken({ sid, uid: row.id, role: row.role, exp }, context.env);
    const tokenHash = await sha256Hex(token);

    await context.env.DB.prepare('INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(sid, row.id, tokenHash, expiresAt, nowIso())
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
