import {
  err,
  getAuthContext,
  handleOptions,
  hashPassword,
  json,
  nowIso,
  serializeProfile,
  type PagesContext,
} from '../_lib';

export async function onRequestOptions(): Promise<Response> {
  return handleOptions();
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const auth = await getAuthContext(context.request, context.env);
  if (!auth) {
    return json({ authenticated: false, user: null, profile: null, accountStatus: { found: false, is_active: false, blocked: false, blocked_reason: null } }, 200);
  }

  const profile = serializeProfile(auth.profile);
  const blocked = !profile.is_active || Boolean(profile.blocked_reason);
  return json({
    authenticated: true,
    user: { id: profile.id, email: profile.email, role: profile.role },
    profile,
    accountStatus: {
      found: true,
      is_active: profile.is_active,
      blocked,
      blocked_reason: profile.blocked_reason ?? null,
    },
  });
}

export async function onRequestPatch(context: PagesContext): Promise<Response> {
  const auth = await getAuthContext(context.request, context.env);
  if (!auth) return err('Unauthorized', 401);

  const body = (await context.request.json()) as { password?: string };
  const password = String(body?.password || '');
  if (password.length < 8) {
    return err('Password must be at least 8 characters.', 400);
  }

  const { hash, salt } = await hashPassword(password);
  await context.env.DB.prepare(
    'UPDATE profiles SET password_hash = ?, password_salt = ?, must_change_password = 0, updated_at = ? WHERE id = ?',
  )
    .bind(hash, salt, nowIso(), auth.profile.id)
    .run();

  return json({ ok: true });
}
