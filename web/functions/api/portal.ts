import {
  err,
  getAuthContext,
  getSubtreeUserIds,
  handleOptions,
  json,
  nowIso,
  serializeProfile,
  type DbProfile,
  type PagesContext,
} from './_lib';

export async function onRequestOptions(): Promise<Response> {
  return handleOptions();
}

async function getSetting<T>(context: PagesContext, key: string, fallback: T): Promise<T> {
  const row = await context.env.DB.prepare('SELECT value FROM system_settings WHERE key = ?').bind(key).first<{ value: string }>();
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

async function setSetting(context: PagesContext, key: string, value: unknown, userId: string): Promise<void> {
  await context.env.DB.prepare(
    `INSERT INTO system_settings (key, value, updated_by, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
  )
    .bind(key, JSON.stringify(value), userId, nowIso())
    .run();
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const url = new URL(context.request.url);
  const action = url.searchParams.get('action') || '';

  // Public endpoints (needed on LoginPage)
  if (action === 'support-links') {
    const links = await getSetting(context, 'portal_support_links', { whatsapp_url: '', telegram_url: '', email: '' });
    return json({ links });
  }
  if (action === 'login-config') {
    const config = await getSetting(context, 'login_demo_config', { enabled: false, duration_hours: 2, max_per_ip: 1 });
    return json({ config });
  }
  if (action === 'latest-release') {
    const channel = url.searchParams.get('channel') || 'stable';
    const release = await context.env.DB.prepare(
      'SELECT * FROM app_releases WHERE release_channel = ? AND is_published = 1 AND is_latest = 1 ORDER BY published_at DESC LIMIT 1',
    )
      .bind(channel)
      .first();
    return json({ release: release || null });
  }

  const auth = await getAuthContext(context.request, context.env);
  if (!auth) return err('Unauthorized', 401);
  if (!auth.profile.is_active) return err('Account is blocked.', 403);

  if (action === 'branch-analytics' || action === 'owner-analytics') {
    const rootId = url.searchParams.get('branchRootId') || (action === 'owner-analytics' ? auth.profile.id : auth.profile.id);
    const subtreeIds =
      auth.profile.role === 'owner' && action === 'owner-analytics'
        ? (await context.env.DB.prepare('SELECT id FROM profiles').all<{ id: string }>()).results.map((r) => r.id)
        : await getSubtreeUserIds(context.env.DB, rootId);
    const placeholders = subtreeIds.map(() => '?').join(',');

    const usersRes = await context.env.DB.prepare(
      `SELECT p.*, q.quota_limit, q.consumed, q.allocated_out, q.initial_balance, q.total_paid, q.deleted_billable_keys, q.bonus_keys_claimed
       FROM profiles p
       LEFT JOIN quota_accounts q ON q.user_id = p.id
       WHERE p.id IN (${placeholders})
       ORDER BY p.created_at ASC`,
    )
      .bind(...subtreeIds)
      .all();

    const keysRes = await context.env.DB.prepare(
      `SELECT * FROM license_keys WHERE assigned_to IN (${placeholders}) OR created_by IN (${placeholders}) ORDER BY created_at DESC LIMIT 1000`,
    )
      .bind(...subtreeIds, ...subtreeIds)
      .all();

    const roleCounts: Record<string, number> = { owner: 0, admin: 0, master: 0, super_seller: 0, seller: 0 };
    const statusCounts: Record<string, number> = { draft: 0, published: 0, active: 0, expired: 0, revoked: 0, blocked: 0 };
    for (const u of usersRes.results) {
      const r = String((u as { role: string }).role);
      roleCounts[r] = (roleCounts[r] || 0) + 1;
    }
    for (const k of keysRes.results) {
      const s = String((k as { status: string }).status);
      statusCounts[s] = (statusCounts[s] || 0) + 1;
    }

    const profiles = usersRes.results.map((row: Record<string, unknown>) => ({
      ...serializeProfile(row as unknown as DbProfile),
      quota_limit: Number(row.quota_limit ?? 0),
      consumed: Number(row.consumed ?? 0),
      allocated_out: Number(row.allocated_out ?? 0),
    }));

    return json({
      analytics: {
        users: profiles,
        licenses: keysRes.results,
        role_counts: roleCounts,
        status_counts: statusCounts,
        total_users: profiles.length,
        total_keys: keysRes.results.length,
      },
    });
  }

  if (action === 'releases') {
    const res = await context.env.DB.prepare('SELECT * FROM app_releases ORDER BY created_at DESC').all();
    return json({
      releases: res.results.map((r: Record<string, unknown>) => ({
        ...r,
        is_latest: Boolean(r.is_latest),
        is_mandatory: Boolean(r.is_mandatory),
        is_published: Boolean(r.is_published),
      })),
    });
  }

  if (action === 'role-rates') {
    const res = await context.env.DB.prepare('SELECT * FROM role_payment_rates ORDER BY target_role ASC').all();
    return json({ rates: res.results });
  }

  if (action === 'user-rates') {
    const res = await context.env.DB.prepare('SELECT * FROM user_payment_rates').all();
    return json({ rates: res.results });
  }

  if (action === 'notifications') {
    const res = await context.env.DB.prepare('SELECT * FROM portal_notifications ORDER BY created_at DESC LIMIT 100').all();
    return json({
      notifications: res.results.map((r: Record<string, unknown>) => ({
        ...r,
        is_active: Boolean(r.is_active),
      })),
    });
  }

  if (action === 'billing-summary') {
    const targetUserId = url.searchParams.get('userId') || auth.profile.id;
    const q = await context.env.DB.prepare('SELECT * FROM quota_accounts WHERE user_id = ?').bind(targetUserId).first<{
      initial_balance: number;
      total_paid: number;
      consumed: number;
      deleted_billable_keys: number;
    }>();
    const userRate = await context.env.DB.prepare('SELECT rate_per_key FROM user_payment_rates WHERE user_id = ?')
      .bind(targetUserId)
      .first<{ rate_per_key: number | null }>();
    const targetProfile = await context.env.DB.prepare('SELECT role FROM profiles WHERE id = ?').bind(targetUserId).first<{ role: string }>();
    const roleRate = targetProfile
      ? await context.env.DB.prepare('SELECT rate_per_key FROM role_payment_rates WHERE target_role = ?')
          .bind(targetProfile.role)
          .first<{ rate_per_key: number }>()
      : null;

    const rate = userRate?.rate_per_key ?? roleRate?.rate_per_key ?? 0;
    const billableKeys = (q?.consumed ?? 0) + (q?.deleted_billable_keys ?? 0);
    const gross = billableKeys * rate;
    const due = Math.max(0, gross + (q?.initial_balance ?? 0) - (q?.total_paid ?? 0));

    return json({
      summary: {
        rate_per_key: rate,
        initial_balance: q?.initial_balance ?? 0,
        total_paid: q?.total_paid ?? 0,
        billable_keys_used: billableKeys,
        demo_keys_used: 0,
        gross_usage_amount: gross,
        due_amount: due,
        due_keys: rate > 0 ? Math.ceil(due / rate) : 0,
        wallet_credit_remaining: Math.max(0, (q?.total_paid ?? 0) - gross - (q?.initial_balance ?? 0)),
      },
    });
  }

  if (action === 'payment-settlements') {
    const userId = url.searchParams.get('userId') || auth.profile.id;
    const res = await context.env.DB.prepare('SELECT * FROM payment_settlements WHERE user_id = ? ORDER BY created_at DESC LIMIT 100')
      .bind(userId)
      .all();
    return json({ settlements: res.results });
  }

  if (action === 'installer-links') {
    const links = await getSetting(context, 'portal_installer_links', { windows_url: '', mac_url: '', notes: '' });
    return json({ links });
  }

  if (action === 'seller-bonus') {
    const q = await context.env.DB.prepare('SELECT consumed, bonus_keys_claimed FROM quota_accounts WHERE user_id = ?')
      .bind(auth.profile.id)
      .first<{ consumed: number; bonus_keys_claimed: number }>();
    const consumed = q?.consumed ?? 0;
    const claimed = q?.bonus_keys_claimed ?? 0;
    const eligible = Math.max(0, Math.floor(consumed / 10) - claimed);
    return json({ status: { consumed, bonus_keys_claimed: claimed, eligible_bonus_keys: eligible } });
  }

  if (action === 'demo-generator') {
    const roles = await getSetting(context, 'demo_generator_roles', ['owner', 'admin', 'master', 'super_seller', 'seller']);
    return json({ config: { allowed_roles: roles, can_use: roles.includes(auth.profile.role) } });
  }

  if (action === 'demo-success-images') {
    const res = await context.env.DB.prepare('SELECT * FROM demo_success_images WHERE created_by = ? ORDER BY created_at DESC LIMIT 50')
      .bind(auth.profile.id)
      .all();
    return json({ images: res.results });
  }

  if (action === 'booking-captures') {
    const res = await context.env.DB.prepare(
      "SELECT * FROM image_captures WHERE capture_type = 'booking_success' ORDER BY created_at DESC LIMIT 100",
    ).all();
    return json({ captures: res.results });
  }

  return err(`Unknown portal GET action: ${action}`, 400);
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const auth = await getAuthContext(context.request, context.env);
  if (!auth) return err('Unauthorized', 401);
  if (!auth.profile.is_active) return err('Account is blocked.', 403);

  const body = (await context.request.json()) as Record<string, unknown>;
  const action = String(body.action || '');
  const now = nowIso();

  if (action === 'publish-release') {
    if (auth.profile.role !== 'owner') return err('Only Owner can publish releases.', 403);
    const id = crypto.randomUUID();
    const channel = String(body.release_channel || 'stable');
    if (body.is_latest) {
      await context.env.DB.prepare('UPDATE app_releases SET is_latest = 0 WHERE release_channel = ?').bind(channel).run();
    }
    await context.env.DB.prepare(
      `INSERT INTO app_releases (id, version, release_channel, download_url, file_name, file_size, sha256, release_notes, is_latest, is_mandatory, is_published, min_supported_version, published_by, published_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)`,
    )
      .bind(
        id,
        String(body.version || '1.0.0'),
        channel,
        String(body.download_url || ''),
        String(body.file_name || 'installer.exe'),
        body.file_size ? Number(body.file_size) : null,
        String(body.sha256 || ''),
        String(body.release_notes || ''),
        body.is_latest ? 1 : 0,
        body.is_mandatory ? 1 : 0,
        body.min_supported_version ? String(body.min_supported_version) : null,
        auth.profile.id,
        now,
        now,
        now,
      )
      .run();
    return json({ ok: true, id }, 201);
  }

  if (action === 'delete-release') {
    if (auth.profile.role !== 'owner') return err('Only Owner can delete releases.', 403);
    await context.env.DB.prepare('DELETE FROM app_releases WHERE id = ?').bind(String(body.releaseId || '')).run();
    return json({ ok: true });
  }

  if (action === 'set-role-rates') {
    if (auth.profile.role !== 'owner') return err('Only Owner can update role rates.', 403);
    const rates = (body.rates || {}) as Record<string, number>;
    const stmts = Object.entries(rates).map(([role, rate]) =>
      context.env.DB.prepare('UPDATE role_payment_rates SET rate_per_key = ?, updated_by = ?, updated_at = ? WHERE target_role = ?').bind(
        Number(rate),
        auth.profile.id,
        now,
        role,
      ),
    );
    if (stmts.length > 0) await context.env.DB.batch(stmts);
    return json({ ok: true });
  }

  if (action === 'set-user-rate') {
    if (auth.profile.role !== 'owner') return err('Only Owner can set user rates.', 403);
    await context.env.DB.prepare(
      `INSERT INTO user_payment_rates (user_id, rate_per_key, currency, billing_cycle, notes, updated_by, updated_at)
       VALUES (?, ?, 'INR', 'per_key', ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET rate_per_key = excluded.rate_per_key, notes = excluded.notes, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    )
      .bind(String(body.userId || ''), body.ratePerKey === null ? null : Number(body.ratePerKey), String(body.notes || ''), auth.profile.id, now)
      .run();
    return json({ ok: true });
  }

  if (action === 'send-notification') {
    const id = crypto.randomUUID();
    await context.env.DB.prepare(
      'INSERT INTO portal_notifications (id, title, message, notification_type, target_role, target_user_id, due_amount, due_date, is_active, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)',
    )
      .bind(
        id,
        String(body.title || ''),
        String(body.message || ''),
        String(body.notificationType || 'alert'),
        body.targetRole ? String(body.targetRole) : null,
        body.targetUserId ? String(body.targetUserId) : null,
        body.dueAmount !== undefined && body.dueAmount !== null ? Number(body.dueAmount) : null,
        body.dueDate ? String(body.dueDate) : null,
        auth.profile.id,
        now,
      )
      .run();
    return json({ ok: true, id }, 201);
  }

  if (action === 'toggle-notification') {
    await context.env.DB.prepare('UPDATE portal_notifications SET is_active = ? WHERE id = ?')
      .bind(body.isActive ? 1 : 0, String(body.notificationId || ''))
      .run();
    return json({ ok: true });
  }

  if (action === 'set-installer-links') {
    if (auth.profile.role !== 'owner') return err('Only Owner can update installer links.', 403);
    await setSetting(context, 'portal_installer_links', body.links || {}, auth.profile.id);
    return json({ ok: true });
  }

  if (action === 'set-demo-generator-roles') {
    if (auth.profile.role !== 'owner') return err('Only Owner can update demo generator roles.', 403);
    await setSetting(context, 'demo_generator_roles', body.roles || [], auth.profile.id);
    return json({ ok: true });
  }

  if (action === 'save-demo-success-image') {
    const id = crypto.randomUUID();
    await context.env.DB.prepare(
      'INSERT INTO demo_success_images (id, created_by, from_code, to_code, train_no, travel_class, quota, irctc_user_id, booked_time, pnr_masked, image_data_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(
        id,
        auth.profile.id,
        String(body.from_code || ''),
        String(body.to_code || ''),
        String(body.train_no || ''),
        String(body.travel_class || ''),
        String(body.quota || ''),
        String(body.irctc_user_id || ''),
        String(body.booked_time || ''),
        String(body.pnr_masked || ''),
        String(body.image_data_url || ''),
        now,
      )
      .run();
    return json({ ok: true, id }, 201);
  }

  if (action === 'delete-demo-success-images') {
    const ids = Array.isArray(body.ids) ? (body.ids as string[]) : [];
    for (const id of ids) {
      await context.env.DB.prepare('DELETE FROM demo_success_images WHERE id = ? AND created_by = ?')
        .bind(id, auth.profile.id)
        .run();
    }
    return json({ ok: true });
  }

  if (action === 'claim-seller-bonus') {
    const q = await context.env.DB.prepare('SELECT consumed, bonus_keys_claimed FROM quota_accounts WHERE user_id = ?')
      .bind(auth.profile.id)
      .first<{ consumed: number; bonus_keys_claimed: number }>();
    const eligible = Math.max(0, Math.floor((q?.consumed ?? 0) / 10) - (q?.bonus_keys_claimed ?? 0));
    if (eligible <= 0) return err('No bonus keys available to claim.', 400);
    await context.env.DB.prepare('UPDATE quota_accounts SET quota_limit = quota_limit + ?, bonus_keys_claimed = bonus_keys_claimed + ?, updated_at = ? WHERE user_id = ?')
      .bind(eligible, eligible, now, auth.profile.id)
      .run();
    return json({ ok: true, claimed: eligible });
  }

  if (action === 'cleanup-keys') {
    const statuses = Array.isArray(body.statuses) ? (body.statuses as string[]) : ['expired', 'revoked'];
    const placeholders = statuses.map(() => '?').join(',');
    const res = await context.env.DB.prepare(`DELETE FROM license_keys WHERE status IN (${placeholders})`)
      .bind(...statuses)
      .run();
    return json({ ok: true, meta: res.meta });
  }

  return err(`Unknown portal POST action: ${action}`, 400);
}
