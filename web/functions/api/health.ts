import { err, handleOptions, json, type PagesContext } from './_lib';

export async function onRequestOptions(): Promise<Response> {
  return handleOptions();
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  try {
    const ping = await context.env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>();
    const tables = await context.env.DB.prepare(
      "SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table'",
    ).first<{ count: number }>();

    return json({
      ok: ping?.ok === 1,
      service: 'tatkal-pro-staging',
      database: 'tatkal-pro-staging-db',
      tables: tables?.count ?? 0,
      timestamp: new Date().toISOString(),
    });
  } catch (e) {
    return err((e as Error).message || 'D1 health check failed', 500);
  }
}
