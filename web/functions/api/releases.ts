import { handleOptions, json, type PagesContext } from './_lib';

export async function onRequestOptions(): Promise<Response> {
  return handleOptions();
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const url = new URL(context.request.url);
  const channel = url.searchParams.get('channel') || 'stable';
  const release = await context.env.DB.prepare(
    'SELECT * FROM app_releases WHERE release_channel = ? AND is_published = 1 AND is_latest = 1 ORDER BY published_at DESC LIMIT 1',
  )
    .bind(channel)
    .first();

  return json({ release: release || null });
}
