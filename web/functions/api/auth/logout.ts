import { extractToken, handleOptions, json, sha256Hex, type PagesContext } from '../_lib';

export async function onRequestOptions(): Promise<Response> {
  return handleOptions();
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const token = extractToken(context.request);
  if (token) {
    try {
      const tokenHash = await sha256Hex(token);
      await context.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    } catch {
      // ignore cleanup error on logout
    }
  }

  return json(
    { ok: true },
    200,
    { 'Set-Cookie': 'nasa_session=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0' },
  );
}
