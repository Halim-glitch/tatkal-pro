import { handleOptions, json, nowIso, sha256Hex, signEd25519Json, type PagesContext } from '../_lib';

export async function onRequestOptions(): Promise<Response> {
  return handleOptions();
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const body = (await context.request.json()) as {
      licenseKey?: string;
      hwidHash?: string;
      hardwareUuid?: string;
      installationId?: string;
      deviceName?: string;
      appVersion?: string;
      platform?: string;
      requestId?: string;
      timestamp?: string;
      mode?: string;
    };

    const rawKey = String(body.licenseKey || '').trim().toUpperCase();
    const requestId = String(body.requestId || crypto.randomUUID());
    const rawHwid = String(body.hwidHash || body.hardwareUuid || body.installationId || '').trim();
    const hwidHash = rawHwid ? await sha256Hex(rawHwid) : '';
    const deviceName = String(body.deviceName || 'Desktop').trim();
    const ip = context.request.headers.get('CF-Connecting-IP') || 'unknown';
    const now = nowIso();

    if (!rawKey) {
      return json({ ok: false, code: 'LICENSE_INVALID', message: 'License key is required.', requestId }, 400);
    }

    const keyHash = await sha256Hex(rawKey);
    const secret = await context.env.DB.prepare('SELECT license_id FROM license_secrets WHERE key_hash = ?')
      .bind(keyHash)
      .first<{ license_id: string }>();

    if (!secret) {
      await context.env.DB.prepare(
        'INSERT INTO verification_attempts (key_prefix, request_id, hwid_hash, installation_id, ip_address, app_version, platform, outcome_code, ok, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)',
      )
        .bind(
          rawKey.slice(0, 14),
          requestId,
          hwidHash || null,
          body.installationId || null,
          ip,
          body.appVersion || null,
          body.platform || null,
          'LICENSE_INVALID',
          now,
        )
        .run();
      return json({ ok: false, code: 'LICENSE_INVALID', message: 'The license key is not valid.', requestId }, 404);
    }

    const lic = await context.env.DB.prepare('SELECT * FROM license_keys WHERE id = ?')
      .bind(secret.license_id)
      .first<{
        id: string;
        key_prefix: string;
        status: string;
        duration_days: number;
        activated_at: string | null;
        expires_at: string | null;
        hwid_hash: string | null;
        max_devices: number;
        activation_count: number;
        is_demo: number;
      }>();

    if (!lic) {
      return json({ ok: false, code: 'LICENSE_INVALID', message: 'License not found.', requestId }, 404);
    }

    if (lic.status === 'draft') {
      return json({ ok: false, code: 'LICENSE_NOT_PUBLISHED', message: 'This license key has not been published yet.', requestId }, 403);
    }
    if (lic.status === 'blocked') {
      return json({ ok: false, code: 'LICENSE_BLOCKED', message: 'This license has been blocked.', requestId }, 403);
    }
    if (lic.status === 'revoked') {
      return json({ ok: false, code: 'LICENSE_REVOKED', message: 'This license has been revoked.', requestId }, 403);
    }
    if (lic.status === 'expired' || (lic.expires_at && new Date(lic.expires_at).getTime() < Date.now())) {
      await context.env.DB.prepare("UPDATE license_keys SET status = 'expired', updated_at = ? WHERE id = ?").bind(now, lic.id).run();
      return json({ ok: false, code: 'LICENSE_EXPIRED', message: 'This license has expired.', requestId }, 403);
    }

    if (lic.hwid_hash && hwidHash && lic.hwid_hash !== hwidHash) {
      await context.env.DB.prepare(
        'INSERT INTO key_logs (license_id, event_type, details, ip_address, device_name, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
        .bind(lic.id, 'HWID_MISMATCH', JSON.stringify({ expected: lic.hwid_hash, received: hwidHash }), ip, deviceName, now)
        .run();
      return json(
        { ok: false, code: 'DEVICE_MISMATCH', message: 'This license is already bound to a different device.', requestId },
        403,
      );
    }

    let activatedAt = lic.activated_at;
    let expiresAt = lic.expires_at;
    const isFirstActivation = !activatedAt;
    if (!activatedAt) {
      activatedAt = now;
      expiresAt = new Date(Date.now() + lic.duration_days * 86400 * 1000).toISOString();
    }

    const effectiveExpiresAt = expiresAt || new Date(Date.now() + lic.duration_days * 86400 * 1000).toISOString();
    const leftDays = Math.max(0, Math.ceil((new Date(effectiveExpiresAt).getTime() - Date.now()) / (86400 * 1000)));
    const offlineRow = await context.env.DB.prepare("SELECT value FROM system_settings WHERE key = 'offline_grace_hours'").first<{
      value: string;
    }>();
    const offlineGraceHours = offlineRow ? Number(JSON.parse(offlineRow.value)) || 0 : 0;

    const newsRow = await context.env.DB.prepare("SELECT value FROM system_settings WHERE key = 'desktop_news'").first<{
      value: string;
    }>();
    const news = newsRow ? JSON.parse(newsRow.value) : { date: '', items: [] };

    const stmts = [
      context.env.DB.prepare(
        "UPDATE license_keys SET status = 'active', activated_at = ?, expires_at = ?, hwid_hash = COALESCE(hwid_hash, ?), device_name = ?, activation_count = activation_count + 1, updated_at = ? WHERE id = ?",
      ).bind(activatedAt, effectiveExpiresAt, hwidHash || null, deviceName, now, lic.id),
      context.env.DB.prepare(
        'INSERT INTO verification_attempts (license_id, key_prefix, request_id, hwid_hash, installation_id, ip_address, app_version, platform, outcome_code, ok, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)',
      ).bind(
        lic.id,
        lic.key_prefix,
        requestId,
        hwidHash || null,
        body.installationId || null,
        ip,
        body.appVersion || null,
        body.platform || null,
        'LICENSE_VALID',
        now,
      ),
      context.env.DB.prepare(
        'INSERT INTO key_logs (license_id, event_type, details, ip_address, device_name, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).bind(
        lic.id,
        isFirstActivation ? 'KEY_ACTIVATED' : 'KEY_VERIFIED',
        JSON.stringify({ app_version: body.appVersion || null, platform: body.platform || null }),
        ip,
        deviceName,
        now,
      ),
    ];
    await context.env.DB.batch(stmts);

    const serverTime = nowIso();
    const canonicalPayload = {
      ok: true,
      code: 'LICENSE_VALID',
      status: 'ACTIVE',
      leftDays,
      expiresAt: effectiveExpiresAt,
      serverTime,
      offlineGraceHours,
      requestId,
      timestamp: serverTime,
      hwidHash,
    };

    const signature = await signEd25519Json(canonicalPayload, context.env);

    return json({
      ...canonicalPayload,
      signature,
      license_id: lic.id,
      activated_at: activatedAt,
      expires_at: effectiveExpiresAt,
      is_demo: Boolean(lic.is_demo),
      news,
    });
  } catch (e) {
    return json(
      { ok: false, code: 'SERVICE_UNAVAILABLE', message: (e as Error).message || 'Verification failed.' },
      500,
    );
  }
}
