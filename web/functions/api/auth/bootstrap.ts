import { err, handleOptions, hashPassword, json, nowIso, serializeProfile, type PagesContext } from '../_lib';

export async function onRequestOptions(): Promise<Response> {
  return handleOptions();
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const owner = await context.env.DB.prepare("SELECT id FROM profiles WHERE role = 'owner' LIMIT 1").first<{ id: string }>();
  return json({ owner_exists: Boolean(owner) });
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const existingOwner = await context.env.DB.prepare("SELECT id FROM profiles WHERE role = 'owner' LIMIT 1").first<{ id: string }>();
    if (existingOwner) {
      return err('Owner account already exists.', 409);
    }

    const body = (await context.request.json()) as {
      username?: string;
      email?: string;
      password?: string;
      full_name?: string;
      bootstrap_secret?: string;
      must_change_password?: boolean;
    };

    if (context.env.OWNER_BOOTSTRAP_SECRET && body.bootstrap_secret !== context.env.OWNER_BOOTSTRAP_SECRET) {
      return err('Invalid bootstrap secret.', 403);
    }

    const rawId = String(body?.username || body?.email || '').trim().toLowerCase();
    const email = rawId ? (rawId.includes('@') ? rawId : `${rawId}@nasa.local`) : '';
    const password = String(body?.password || '');
    const fullName = String(body?.full_name || 'NASA Owner').trim() || 'NASA Owner';
    const mustChange = body?.must_change_password === false ? 0 : 1;

    if (!email) return err('Valid username or email is required.', 400);
    if (password.length < 8) return err('Password must be at least 8 characters.', 400);

    const id = crypto.randomUUID();
    const now = nowIso();
    const { hash, salt } = await hashPassword(password);

    await context.env.DB.batch([
      context.env.DB.prepare(
        'INSERT INTO profiles (id, email, full_name, role, parent_id, is_active, must_change_password, password_hash, password_salt, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, 1, ?, ?, ?, ?, ?)',
      ).bind(id, email, fullName, 'owner', mustChange, hash, salt, now, now),
      context.env.DB.prepare(
        'INSERT INTO quota_accounts (user_id, quota_limit, consumed, allocated_out, initial_balance, total_paid, deleted_billable_keys, bonus_keys_claimed, updated_at) VALUES (?, 100000, 0, 0, 0, 0, 0, 0, ?)',
      ).bind(id, now),
    ]);

    const row = await context.env.DB.prepare('SELECT * FROM profiles WHERE id = ?').bind(id).first();
    return json({ ok: true, profile: row ? serializeProfile(row as never) : { id, email, full_name: fullName, role: 'owner' } }, 201);
  } catch (e) {
    return err((e as Error).message || 'Bootstrap failed.', 500);
  }
}
