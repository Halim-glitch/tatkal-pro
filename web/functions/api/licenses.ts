import {
  err,
  generateLicenseKeyFromTemplate,
  getAuthContext,
  getKeyPrefix,
  getSubtreeUserIds,
  handleOptions,
  json,
  nowIso,
  sha256Hex,
  type PagesContext,
} from './_lib';

export async function onRequestOptions(): Promise<Response> {
  return handleOptions();
}

function serializeLicense(row: Record<string, unknown>) {
  let metadata: Record<string, unknown> = {};
  try {
    metadata = typeof row.metadata === 'string' ? JSON.parse(row.metadata) : (row.metadata as Record<string, unknown>) || {};
  } catch {
    metadata = {};
  }
  return {
    ...row,
    starts_on_activation: Boolean(row.starts_on_activation),
    is_demo: Boolean(row.is_demo),
    metadata,
  };
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const url = new URL(context.request.url);
  const action = url.searchParams.get('action') || 'list';

  const auth = await getAuthContext(context.request, context.env);
  if (!auth) return err('Unauthorized', 401);
  if (!auth.profile.is_active) return err('Account is blocked.', 403);

  if (action === 'check_custom_key') {
    const raw = (url.searchParams.get('keyName') || url.searchParams.get('customKey') || '').trim().toUpperCase();
    if (!raw) return json({ available: false, reason: 'Key name is empty.' });
    const keyHash = await sha256Hex(raw);
    const exists = await context.env.DB.prepare('SELECT license_id FROM license_secrets WHERE key_hash = ?').bind(keyHash).first();
    const existsName = await context.env.DB.prepare('SELECT id FROM license_keys WHERE upper(full_key) = ? OR upper(key_name) = ?')
      .bind(raw, raw)
      .first();
    return json({ available: !exists && !existsName });
  }

  if (action === 'logs') {
    const licenseId = url.searchParams.get('licenseId');
    const subtreeIds =
      auth.profile.role === 'owner'
        ? null
        : await getSubtreeUserIds(context.env.DB, auth.profile.id);

    let rows;
    if (licenseId) {
      rows = await context.env.DB.prepare('SELECT * FROM key_logs WHERE license_id = ? ORDER BY created_at DESC LIMIT 200')
        .bind(licenseId)
        .all();
    } else if (!subtreeIds) {
      rows = await context.env.DB.prepare('SELECT * FROM key_logs ORDER BY created_at DESC LIMIT 200').all();
    } else {
      const placeholders = subtreeIds.map(() => '?').join(',');
      rows = await context.env.DB.prepare(
        `SELECT kl.* FROM key_logs kl
         LEFT JOIN license_keys lk ON lk.id = kl.license_id
         WHERE kl.actor_id IN (${placeholders}) OR lk.assigned_to IN (${placeholders}) OR lk.created_by IN (${placeholders})
         ORDER BY kl.created_at DESC LIMIT 200`,
      )
        .bind(...subtreeIds, ...subtreeIds, ...subtreeIds)
        .all();
    }
    return json({
      logs: rows.results.map((r: Record<string, unknown>) => ({
        ...r,
        details: typeof r.details === 'string' ? JSON.parse(r.details) : r.details || {},
      })),
    });
  }

  if (action === 'evidence') {
    const licenseId = url.searchParams.get('licenseId') || '';
    const rows = await context.env.DB.prepare(
      'SELECT id, license_id, uploaded_by, storage_path, file_name, content_type, file_size, capture_type, notes, created_at FROM image_captures WHERE license_id = ? ORDER BY created_at DESC',
    )
      .bind(licenseId)
      .all();
    return json({ captures: rows.results });
  }

  if (action === 'evidence_download') {
    const captureId = url.searchParams.get('captureId') || '';
    const row = await context.env.DB.prepare('SELECT image_data_url, storage_path FROM image_captures WHERE id = ?')
      .bind(captureId)
      .first<{ image_data_url: string | null; storage_path: string }>();
    if (!row) return err('Capture not found.', 404);
    return json({ url: row.image_data_url || row.storage_path });
  }

  // Default: list accessible licenses
  let res;
  if (auth.profile.role === 'owner') {
    res = await context.env.DB.prepare('SELECT * FROM license_keys ORDER BY created_at DESC LIMIT 1000').all();
  } else {
    const subtreeIds = await getSubtreeUserIds(context.env.DB, auth.profile.id);
    const placeholders = subtreeIds.map(() => '?').join(',');
    res = await context.env.DB.prepare(
      `SELECT * FROM license_keys WHERE created_by IN (${placeholders}) OR assigned_to IN (${placeholders}) ORDER BY created_at DESC LIMIT 1000`,
    )
      .bind(...subtreeIds, ...subtreeIds)
      .all();
  }

  return json({ licenses: res.results.map((r) => serializeLicense(r as Record<string, unknown>)) });
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const body = (await context.request.json()) as Record<string, unknown>;
  const action = String(body.action || 'generate');
  const now = nowIso();

  // Public login demo key endpoint
  if (action === 'login_demo_key') {
    const cfgRow = await context.env.DB.prepare("SELECT value FROM system_settings WHERE key = 'login_demo_config'").first<{
      value: string;
    }>();
    const cfg = cfgRow ? JSON.parse(cfgRow.value) : { enabled: false, duration_hours: 2 };
    if (!cfg.enabled) return err('Public demo key generation is currently disabled.', 403);

    const owner = await context.env.DB.prepare("SELECT id FROM profiles WHERE role = 'owner' LIMIT 1").first<{ id: string }>();
    if (!owner) return err('Portal owner is not configured yet.', 400);

    const fullKey = generateLicenseKeyFromTemplate('DEMO-XXXXXXXX-XXXXXXXX');
    const keyHash = await sha256Hex(fullKey);
    const id = crypto.randomUUID();
    const ip = context.request.headers.get('CF-Connecting-IP') || 'unknown';

    await context.env.DB.batch([
      context.env.DB.prepare(
        `INSERT INTO license_keys (id, key_prefix, full_key, key_name, created_by, assigned_to, status, duration_days, starts_on_activation, published_at, max_devices, activation_count, is_demo, metadata, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'published', 1, 1, ?, 1, 0, 1, ?, ?, ?)`,
      ).bind(id, getKeyPrefix(fullKey), fullKey, 'Login Demo Key', owner.id, owner.id, now, JSON.stringify({ demo_hours: cfg.duration_hours || 2 }), now, now),
      context.env.DB.prepare('INSERT INTO license_secrets (license_id, key_hash, format_template, created_at) VALUES (?, ?, ?, ?)').bind(
        id,
        keyHash,
        'DEMO-XXXXXXXX-XXXXXXXX',
        now,
      ),
      context.env.DB.prepare('INSERT INTO login_demo_requests (id, ip_address, license_id, created_at) VALUES (?, ?, ?, ?)').bind(
        crypto.randomUUID(),
        ip,
        id,
        now,
      ),
    ]);

    return json({ ok: true, key: fullKey, license_id: id, duration_hours: cfg.duration_hours || 2 }, 201);
  }

  const auth = await getAuthContext(context.request, context.env);
  if (!auth) return err('Unauthorized', 401);
  if (!auth.profile.is_active) return err('Account is blocked.', 403);

  if (action === 'upload_evidence') {
    const licenseId = String(body.licenseId || '');
    const fileName = String(body.fileName || 'capture.png');
    const contentType = String(body.contentType || 'image/png');
    const fileSize = Math.max(1, Number(body.fileSize || 1024));
    const captureType = String(body.captureType || 'verification_screenshot');
    const notes = body.notes ? String(body.notes) : null;
    const imageDataUrl = body.imageDataUrl ? String(body.imageDataUrl) : null;
    const id = crypto.randomUUID();
    const storagePath = `d1://captures/${licenseId}/${id}-${fileName}`;

    await context.env.DB.prepare(
      `INSERT INTO image_captures (id, license_id, uploaded_by, storage_path, file_name, content_type, file_size, capture_type, notes, image_data_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(id, licenseId, auth.profile.id, storagePath, fileName, contentType, fileSize, captureType, notes, imageDataUrl, now)
      .run();

    return json({ ok: true, id, storage_path: storagePath }, 201);
  }

  if (action === 'generate_demo_batch') {
    const batchLabel = String(body.batchLabel || 'DEMO').trim();
    const assignedTo = body.assignedTo ? String(body.assignedTo) : auth.profile.id;
    const batchId = crypto.randomUUID();
    const keys: string[] = [];
    const stmts = [];

    for (let i = 0; i < 5; i++) {
      const fullKey = generateLicenseKeyFromTemplate('DEMO-XXXXXXXX-XXXXXXXX-XXXXXXXX');
      const keyHash = await sha256Hex(fullKey);
      const id = crypto.randomUUID();
      keys.push(fullKey);
      stmts.push(
        context.env.DB.prepare(
          `INSERT INTO license_keys (id, key_prefix, full_key, key_name, created_by, assigned_to, status, duration_days, starts_on_activation, published_at, max_devices, activation_count, is_demo, demo_batch_id, metadata, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'published', 1, 1, ?, 1, 0, 1, ?, ?, ?, ?)`,
        ).bind(id, getKeyPrefix(fullKey), fullKey, `${batchLabel}-${i + 1}`, auth.profile.id, assignedTo, now, batchId, '{}', now, now),
      );
      stmts.push(
        context.env.DB.prepare('INSERT INTO license_secrets (license_id, key_hash, format_template, created_at) VALUES (?, ?, ?, ?)').bind(
          id,
          keyHash,
          'DEMO-XXXXXXXX-XXXXXXXX-XXXXXXXX',
          now,
        ),
      );
    }

    await context.env.DB.batch(stmts);
    return json({ ok: true, batch_id: batchId, keys }, 201);
  }

  // Standard license key generation
  const durationDays = Math.min(3650, Math.max(1, Math.floor(Number(body.durationDays ?? 30))));
  const maxDevices = Math.min(10, Math.max(1, Math.floor(Number(body.maxDevices ?? 1))));
  const assignedTo = body.assignedTo ? String(body.assignedTo) : auth.profile.id;
  const keyName = body.keyName ? String(body.keyName).trim() : null;
  const customKey = body.customKey ? String(body.customKey).trim().toUpperCase() : null;
  const publishNow = body.publishNow !== false;

  if (auth.profile.role !== 'owner') {
    const q = await context.env.DB.prepare('SELECT quota_limit, consumed, allocated_out FROM quota_accounts WHERE user_id = ?')
      .bind(auth.profile.id)
      .first<{ quota_limit: number; consumed: number; allocated_out: number }>();
    const available = (q?.quota_limit ?? 0) - (q?.consumed ?? 0) - (q?.allocated_out ?? 0);
    if (available < 1) return err('Insufficient key quota.', 400);
  }

  const fmtRow = await context.env.DB.prepare("SELECT value FROM system_settings WHERE key = 'license_format'").first<{ value: string }>();
  const formatTemplate = fmtRow ? JSON.parse(fmtRow.value) : 'HUMERA-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX';
  const fullKey = customKey || generateLicenseKeyFromTemplate(formatTemplate);
  const keyHash = await sha256Hex(fullKey);

  const dup = await context.env.DB.prepare('SELECT license_id FROM license_secrets WHERE key_hash = ?').bind(keyHash).first();
  if (dup) return err('This license key already exists.', 409);

  const id = crypto.randomUUID();
  const status = publishNow ? 'published' : 'draft';
  const stmts = [
    context.env.DB.prepare(
      `INSERT INTO license_keys (id, key_prefix, full_key, key_name, created_by, assigned_to, status, duration_days, starts_on_activation, published_at, max_devices, activation_count, is_demo, metadata, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 0, 0, ?, ?, ?)`,
    ).bind(id, getKeyPrefix(fullKey), fullKey, keyName, auth.profile.id, assignedTo, status, durationDays, publishNow ? now : null, maxDevices, '{}', now, now),
    context.env.DB.prepare('INSERT INTO license_secrets (license_id, key_hash, format_template, created_at) VALUES (?, ?, ?, ?)').bind(
      id,
      keyHash,
      formatTemplate,
      now,
    ),
    context.env.DB.prepare(
      'INSERT INTO key_logs (license_id, actor_id, event_type, details, created_at) VALUES (?, ?, ?, ?, ?)',
    ).bind(id, auth.profile.id, 'KEY_GENERATED', JSON.stringify({ duration_days: durationDays, assigned_to: assignedTo }), now),
  ];

  if (auth.profile.role !== 'owner') {
    stmts.push(
      context.env.DB.prepare('UPDATE quota_accounts SET consumed = consumed + 1, updated_at = ? WHERE user_id = ?').bind(
        now,
        auth.profile.id,
      ),
    );
  }

  await context.env.DB.batch(stmts);
  const created = await context.env.DB.prepare('SELECT * FROM license_keys WHERE id = ?').bind(id).first();
  return json({ ok: true, key: fullKey, license: created ? serializeLicense(created as Record<string, unknown>) : { id } }, 201);
}

export async function onRequestPatch(context: PagesContext): Promise<Response> {
  const auth = await getAuthContext(context.request, context.env);
  if (!auth) return err('Unauthorized', 401);
  if (!auth.profile.is_active) return err('Account is blocked.', 403);

  const body = (await context.request.json()) as Record<string, unknown>;
  const action = String(body.action || '');
  const licenseId = String(body.licenseId || '');
  const reason = String(body.reason || '').trim();
  const now = nowIso();

  if (action === 'bulk_update') {
    const ids = Array.isArray(body.licenseIds) ? (body.licenseIds as string[]) : [];
    const bulkAction = String(body.bulkAction || 'block');
    if (ids.length === 0) return json({ ok: true, affected: 0 });
    const stmts = ids.map((id) => {
      if (bulkAction === 'unblock') {
        return context.env.DB.prepare(
          "UPDATE license_keys SET status = CASE WHEN activated_at IS NOT NULL THEN 'active' ELSE 'published' END, blocked_by_user_id = NULL, blocked_by_role = NULL, blocked_at = NULL, updated_at = ? WHERE id = ?",
        ).bind(now, id);
      }
      if (bulkAction === 'revoke') {
        return context.env.DB.prepare(
          "UPDATE license_keys SET status = 'revoked', revoked_at = ?, revoked_reason = ?, updated_at = ? WHERE id = ?",
        ).bind(now, reason || 'Bulk revoked', now, id);
      }
      return context.env.DB.prepare(
        "UPDATE license_keys SET status = 'blocked', blocked_by_user_id = ?, blocked_by_role = ?, blocked_at = ?, updated_at = ? WHERE id = ?",
      ).bind(auth.profile.id, auth.profile.role, now, now, id);
    });
    await context.env.DB.batch(stmts);
    return json({ ok: true, affected: stmts.length });
  }

  if (!licenseId) return err('licenseId is required.', 400);

  if (action === 'publish') {
    await context.env.DB.batch([
      context.env.DB.prepare("UPDATE license_keys SET status = 'published', published_at = COALESCE(published_at, ?), updated_at = ? WHERE id = ?").bind(now, now, licenseId),
      context.env.DB.prepare('INSERT INTO key_logs (license_id, actor_id, event_type, details, created_at) VALUES (?, ?, ?, ?, ?)').bind(licenseId, auth.profile.id, 'KEY_PUBLISHED', '{}', now),
    ]);
    return json({ ok: true });
  }

  if (action === 'transfer') {
    const newAssigneeId = String(body.newAssigneeId || '');
    if (!newAssigneeId) return err('newAssigneeId is required.', 400);
    await context.env.DB.batch([
      context.env.DB.prepare('UPDATE license_keys SET assigned_to = ?, updated_at = ? WHERE id = ?').bind(newAssigneeId, now, licenseId),
      context.env.DB.prepare('INSERT INTO key_logs (license_id, actor_id, event_type, details, created_at) VALUES (?, ?, ?, ?, ?)').bind(licenseId, auth.profile.id, 'KEY_TRANSFERRED', JSON.stringify({ new_assignee: newAssigneeId }), now),
    ]);
    return json({ ok: true });
  }

  if (action === 'revoke') {
    await context.env.DB.batch([
      context.env.DB.prepare("UPDATE license_keys SET status = 'revoked', revoked_at = ?, revoked_reason = ?, updated_at = ? WHERE id = ?").bind(now, reason || 'Revoked', now, licenseId),
      context.env.DB.prepare('INSERT INTO key_logs (license_id, actor_id, event_type, details, created_at) VALUES (?, ?, ?, ?, ?)').bind(licenseId, auth.profile.id, 'KEY_REVOKED', JSON.stringify({ reason }), now),
    ]);
    return json({ ok: true });
  }

  if (action === 'block') {
    await context.env.DB.batch([
      context.env.DB.prepare("UPDATE license_keys SET status = 'blocked', blocked_by_user_id = ?, blocked_by_role = ?, blocked_at = ?, updated_at = ? WHERE id = ?").bind(auth.profile.id, auth.profile.role, now, now, licenseId),
      context.env.DB.prepare('INSERT INTO key_logs (license_id, actor_id, event_type, details, created_at) VALUES (?, ?, ?, ?, ?)').bind(licenseId, auth.profile.id, 'KEY_BLOCKED', JSON.stringify({ reason }), now),
    ]);
    return json({ ok: true });
  }

  if (action === 'unblock') {
    await context.env.DB.prepare(
      "UPDATE license_keys SET status = CASE WHEN activated_at IS NOT NULL THEN 'active' ELSE 'published' END, blocked_by_user_id = NULL, blocked_by_role = NULL, blocked_at = NULL, updated_at = ? WHERE id = ?",
    )
      .bind(now, licenseId)
      .run();
    return json({ ok: true });
  }

  if (action === 'reset_device') {
    await context.env.DB.batch([
      context.env.DB.prepare('UPDATE license_keys SET hwid_hash = NULL, device_name = NULL, activation_count = 0, updated_at = ? WHERE id = ?').bind(now, licenseId),
      context.env.DB.prepare('INSERT INTO key_logs (license_id, actor_id, event_type, details, created_at) VALUES (?, ?, ?, ?, ?)').bind(licenseId, auth.profile.id, 'DEVICE_RESET', JSON.stringify({ reason }), now),
    ]);
    return json({ ok: true });
  }

  if (action === 'request_device_reset') {
    await context.env.DB.prepare('INSERT INTO key_logs (license_id, actor_id, event_type, details, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(licenseId, auth.profile.id, 'DEVICE_RESET', JSON.stringify({ requested: true, reason }), now)
      .run();
    return json({ ok: true });
  }

  if (action === 'adjust_duration') {
    const newDurationDays = Math.min(3650, Math.max(1, Math.floor(Number(body.newDurationDays ?? 30))));
    await context.env.DB.prepare('UPDATE license_keys SET duration_days = ?, updated_at = ? WHERE id = ?')
      .bind(newDurationDays, now, licenseId)
      .run();
    return json({ ok: true });
  }

  return err(`Unsupported license action: ${action}`, 400);
}

export async function onRequestDelete(context: PagesContext): Promise<Response> {
  const auth = await getAuthContext(context.request, context.env);
  if (!auth) return err('Unauthorized', 401);

  const body = (await context.request.json()) as { licenseId?: string; reason?: string };
  const licenseId = String(body.licenseId || '');
  if (!licenseId) return err('licenseId is required.', 400);

  await context.env.DB.prepare('DELETE FROM license_keys WHERE id = ?').bind(licenseId).run();
  return json({ ok: true });
}
