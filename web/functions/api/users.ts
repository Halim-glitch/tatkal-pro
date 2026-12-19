import {
  canManageRole,
  err,
  getAuthContext,
  getSubtreeUserIds,
  handleOptions,
  hashPassword,
  json,
  nowIso,
  serializeProfile,
  type AppRole,
  type DbProfile,
  type PagesContext,
} from './_lib';

export async function onRequestOptions(): Promise<Response> {
  return handleOptions();
}

async function assertSubtreeAccess(context: PagesContext, actor: DbProfile, targetUserId: string): Promise<DbProfile> {
  const target = await context.env.DB.prepare('SELECT * FROM profiles WHERE id = ?').bind(targetUserId).first<DbProfile>();
  if (!target) throw new Error('Target user not found.');
  if (actor.role === 'owner') return target;
  const subtree = await getSubtreeUserIds(context.env.DB, actor.id);
  if (!subtree.includes(targetUserId)) {
    throw new Error('Access denied: target user is outside your hierarchy.');
  }
  return target;
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const auth = await getAuthContext(context.request, context.env);
  if (!auth) return err('Unauthorized', 401);
  if (!auth.profile.is_active) return err('Account is blocked.', 403);

  const url = new URL(context.request.url);
  const action = url.searchParams.get('action') || 'list';

  if (action === 'cascade_preview') {
    if (auth.profile.role !== 'owner') return err('Only Owner can preview cascade delete.', 403);
    const targetUserId = url.searchParams.get('targetUserId') || '';
    if (!targetUserId) return err('targetUserId is required.', 400);
    const target = await context.env.DB.prepare('SELECT * FROM profiles WHERE id = ?').bind(targetUserId).first<DbProfile>();
    if (!target) return err('Target user not found.', 404);
    if (target.role === 'owner') return err('Cannot delete Owner account.', 400);

    const subtreeIds = await getSubtreeUserIds(context.env.DB, targetUserId);
    const placeholders = subtreeIds.map(() => '?').join(',');
    const keysCount = await context.env.DB.prepare(
      `SELECT COUNT(*) AS c FROM license_keys WHERE assigned_to IN (${placeholders}) OR created_by IN (${placeholders})`,
    )
      .bind(...subtreeIds, ...subtreeIds)
      .first<{ c: number }>();
    const capturesCount = await context.env.DB.prepare(
      `SELECT COUNT(*) AS c FROM image_captures WHERE uploaded_by IN (${placeholders})`,
    )
      .bind(...subtreeIds)
      .first<{ c: number }>();
    const settlementsCount = await context.env.DB.prepare(
      `SELECT COUNT(*) AS c FROM payment_settlements WHERE user_id IN (${placeholders})`,
    )
      .bind(...subtreeIds)
      .first<{ c: number }>();

    const previewUsers = await context.env.DB.prepare(
      `SELECT id, email, full_name, role, is_active FROM profiles WHERE id IN (${placeholders})`,
    )
      .bind(...subtreeIds)
      .all();

    return json({
      target_user: serializeProfile(target),
      descendant_count: Math.max(0, subtreeIds.length - 1),
      total_users_to_delete: subtreeIds.length,
      license_keys_to_delete: keysCount?.c ?? 0,
      image_captures_to_delete: capturesCount?.c ?? 0,
      payment_settlements_to_delete: settlementsCount?.c ?? 0,
      users: previewUsers.results.map((u) => ({
        ...u,
        is_active: Boolean((u as { is_active: number }).is_active),
      })),
    });
  }

  const subtreeIds =
    auth.profile.role === 'owner'
      ? (await context.env.DB.prepare('SELECT id FROM profiles').all<{ id: string }>()).results.map((r) => r.id)
      : await getSubtreeUserIds(context.env.DB, auth.profile.id);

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

  const users = usersRes.results.map((row: Record<string, unknown>) => ({
    ...serializeProfile(row as unknown as DbProfile),
    quota: {
      user_id: row.id,
      quota_limit: Number(row.quota_limit ?? 0),
      consumed: Number(row.consumed ?? 0),
      allocated_out: Number(row.allocated_out ?? 0),
      initial_balance: Number(row.initial_balance ?? 0),
      total_paid: Number(row.total_paid ?? 0),
      deleted_billable_keys: Number(row.deleted_billable_keys ?? 0),
      bonus_keys_claimed: Number(row.bonus_keys_claimed ?? 0),
    },
  }));

  return json({ users });
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const auth = await getAuthContext(context.request, context.env);
  if (!auth) return err('Unauthorized', 401);
  if (!auth.profile.is_active) return err('Account is blocked.', 403);

  try {
    const body = (await context.request.json()) as {
      email?: string;
      password?: string;
      full_name?: string;
      role?: AppRole;
      quota_limit?: number;
      parent_id?: string;
      initial_balance?: number;
      rate_per_key?: number | null;
    };

    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.full_name || '').trim();
    const role = body.role as AppRole;
    const quotaLimit = Math.max(0, Math.floor(Number(body.quota_limit ?? 0)));
    const initialBalance = Math.max(0, Number(body.initial_balance ?? 0));
    const parentId = body.parent_id && auth.profile.role === 'owner' ? body.parent_id : auth.profile.id;

    if (!email || !email.includes('@')) return err('Valid email is required.', 400);
    if (password.length < 8) return err('Password must be at least 8 characters.', 400);
    if (!role || !canManageRole(auth.profile.role, role)) {
      return err(`Role "${auth.profile.role}" cannot provision "${role}".`, 403);
    }

    const existing = await context.env.DB.prepare('SELECT id FROM profiles WHERE lower(email) = ?').bind(email).first();
    if (existing) return err('A user with this email already exists.', 409);

    if (auth.profile.role !== 'owner' && quotaLimit > 0) {
      const parentQuota = await context.env.DB.prepare('SELECT quota_limit, consumed, allocated_out FROM quota_accounts WHERE user_id = ?')
        .bind(parentId)
        .first<{ quota_limit: number; consumed: number; allocated_out: number }>();
      const available = (parentQuota?.quota_limit ?? 0) - (parentQuota?.consumed ?? 0) - (parentQuota?.allocated_out ?? 0);
      if (quotaLimit > available) {
        return err(`Insufficient available quota (${available} available, requested ${quotaLimit}).`, 400);
      }
    }

    const id = crypto.randomUUID();
    const now = nowIso();
    const { hash, salt } = await hashPassword(password);

    const stmts = [
      context.env.DB.prepare(
        'INSERT INTO profiles (id, email, full_name, role, parent_id, is_active, password_hash, password_salt, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)',
      ).bind(id, email, fullName, role, parentId, hash, salt, now, now),
      context.env.DB.prepare(
        'INSERT INTO quota_accounts (user_id, quota_limit, consumed, allocated_out, initial_balance, total_paid, deleted_billable_keys, bonus_keys_claimed, updated_at) VALUES (?, ?, 0, 0, ?, 0, 0, 0, ?)',
      ).bind(id, quotaLimit, initialBalance, now),
      context.env.DB.prepare(
        'INSERT INTO system_audit_logs (actor_id, action, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).bind(auth.profile.id, 'PROVISION_USER', 'profile', id, JSON.stringify({ email, role, quota_limit: quotaLimit }), now),
    ];

    if (auth.profile.role !== 'owner' && quotaLimit > 0) {
      stmts.push(
        context.env.DB.prepare('UPDATE quota_accounts SET allocated_out = allocated_out + ?, updated_at = ? WHERE user_id = ?').bind(
          quotaLimit,
          now,
          parentId,
        ),
      );
    }

    if (body.rate_per_key !== undefined && body.rate_per_key !== null) {
      stmts.push(
        context.env.DB.prepare(
          'INSERT INTO user_payment_rates (user_id, rate_per_key, currency, billing_cycle, notes, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        ).bind(id, Number(body.rate_per_key), 'INR', 'per_key', '', auth.profile.id, now),
      );
    }

    await context.env.DB.batch(stmts);

    const created = await context.env.DB.prepare('SELECT * FROM profiles WHERE id = ?').bind(id).first<DbProfile>();
    return json({ ok: true, user: created ? serializeProfile(created) : { id, email, full_name: fullName, role } }, 201);
  } catch (e) {
    return err((e as Error).message || 'Failed to provision user.', 400);
  }
}

export async function onRequestPatch(context: PagesContext): Promise<Response> {
  const auth = await getAuthContext(context.request, context.env);
  if (!auth) return err('Unauthorized', 401);
  if (!auth.profile.is_active) return err('Account is blocked.', 403);

  try {
    const body = (await context.request.json()) as Record<string, unknown>;
    const action = String(body.action || '');
    const now = nowIso();

    if (action === 'toggle_active') {
      const targetUserId = String(body.targetUserId || '');
      const isActive = Boolean(body.isActive);
      const reason = String(body.reason || '').trim();
      const target = await assertSubtreeAccess(context, auth.profile, targetUserId);
      if (target.id === auth.profile.id || target.role === 'owner') return err('Cannot block this account.', 400);

      const subtreeIds = await getSubtreeUserIds(context.env.DB, targetUserId);
      const stmts = subtreeIds.map((uid) => {
        if (!isActive) {
          return context.env.DB.prepare(
            'UPDATE profiles SET is_active = 0, blocked_reason = ?, blocked_by = ?, blocked_at = ?, cascade_blocked_by = ?, updated_at = ? WHERE id = ?',
          ).bind(reason || 'Blocked by upline', auth.profile.id, now, uid === targetUserId ? null : targetUserId, now, uid);
        }
        return context.env.DB.prepare(
          'UPDATE profiles SET is_active = 1, blocked_reason = NULL, blocked_by = NULL, blocked_at = NULL, cascade_blocked_by = NULL, updated_at = ? WHERE id = ?',
        ).bind(now, uid);
      });
      await context.env.DB.batch(stmts);
      return json({ ok: true, affected: subtreeIds.length });
    }

    if (action === 'reset_password') {
      const targetUserId = String(body.targetUserId || '');
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < 8) return err('Password must be at least 8 characters.', 400);
      const target = await assertSubtreeAccess(context, auth.profile, targetUserId);
      if (!canManageRole(auth.profile.role, target.role)) return err('Cannot reset password for this role.', 403);
      const { hash, salt } = await hashPassword(newPassword);
      await context.env.DB.batch([
        context.env.DB.prepare('UPDATE profiles SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?').bind(
          hash,
          salt,
          now,
          targetUserId,
        ),
        context.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(targetUserId),
      ]);
      return json({ ok: true });
    }

    if (action === 'set_quota' || action === 'transfer_quota') {
      const targetUserId = String(body.targetUserId || '');
      const reason = String(body.reason || '').trim();
      const target = await assertSubtreeAccess(context, auth.profile, targetUserId);
      const targetQ = await context.env.DB.prepare('SELECT quota_limit, consumed, allocated_out FROM quota_accounts WHERE user_id = ?')
        .bind(targetUserId)
        .first<{ quota_limit: number; consumed: number; allocated_out: number }>();
      const prevLimit = targetQ?.quota_limit ?? 0;
      const newLimit =
        action === 'set_quota' ? Math.max(0, Math.floor(Number(body.newLimit ?? 0))) : Math.max(0, prevLimit + Math.floor(Number(body.amount ?? 0)));
      const delta = newLimit - prevLimit;

      if (newLimit < (targetQ?.consumed ?? 0) + (targetQ?.allocated_out ?? 0)) {
        return err('New quota cannot be lower than already consumed + allocated keys.', 400);
      }

      const stmts = [
        context.env.DB.prepare('UPDATE quota_accounts SET quota_limit = ?, updated_at = ? WHERE user_id = ?').bind(newLimit, now, targetUserId),
        context.env.DB.prepare(
          'INSERT INTO quota_logs (target_user_id, actor_id, previous_limit, new_limit, delta, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        ).bind(targetUserId, auth.profile.id, prevLimit, newLimit, delta, reason, now),
      ];

      if (auth.profile.role !== 'owner' && target.parent_id === auth.profile.id) {
        const actorQ = await context.env.DB.prepare('SELECT quota_limit, consumed, allocated_out FROM quota_accounts WHERE user_id = ?')
          .bind(auth.profile.id)
          .first<{ quota_limit: number; consumed: number; allocated_out: number }>();
        const available = (actorQ?.quota_limit ?? 0) - (actorQ?.consumed ?? 0) - (actorQ?.allocated_out ?? 0);
        if (delta > available) return err(`Insufficient available quota (${available} available).`, 400);
        stmts.push(
          context.env.DB.prepare('UPDATE quota_accounts SET allocated_out = MAX(0, allocated_out + ?), updated_at = ? WHERE user_id = ?').bind(
            delta,
            now,
            auth.profile.id,
          ),
        );
      }
      await context.env.DB.batch(stmts);
      return json({ ok: true, previous_limit: prevLimit, new_limit: newLimit });
    }

    if (action === 'adjust_owner_quota') {
      if (auth.profile.role !== 'owner') return err('Only Owner can adjust own quota.', 403);
      const newLimit = Math.max(0, Math.floor(Number(body.newLimit ?? 0)));
      const reason = String(body.reason || '').trim();
      const q = await context.env.DB.prepare('SELECT quota_limit FROM quota_accounts WHERE user_id = ?')
        .bind(auth.profile.id)
        .first<{ quota_limit: number }>();
      const prev = q?.quota_limit ?? 0;
      await context.env.DB.batch([
        context.env.DB.prepare('UPDATE quota_accounts SET quota_limit = ?, updated_at = ? WHERE user_id = ?').bind(newLimit, now, auth.profile.id),
        context.env.DB.prepare(
          'INSERT INTO quota_logs (target_user_id, actor_id, previous_limit, new_limit, delta, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        ).bind(auth.profile.id, auth.profile.id, prev, newLimit, newLimit - prev, reason, now),
      ]);
      return json({ ok: true, new_limit: newLimit });
    }

    if (action === 'bulk_update') {
      if (auth.profile.role !== 'owner') return err('Only Owner can bulk update users.', 403);
      const userIds = Array.isArray(body.userIds) ? (body.userIds as string[]) : [];
      const bulkAction = body.bulkAction === 'unblock' ? 'unblock' : 'block';
      const reason = String(body.reason || '').trim();
      if (userIds.length === 0) return json({ ok: true, affected: 0 });
      const stmts = userIds
        .filter((uid) => uid !== auth.profile.id)
        .map((uid) =>
          bulkAction === 'block'
            ? context.env.DB.prepare(
                'UPDATE profiles SET is_active = 0, blocked_reason = ?, blocked_by = ?, blocked_at = ?, updated_at = ? WHERE id = ? AND role != ?',
              ).bind(reason || 'Bulk blocked', auth.profile.id, now, now, uid, 'owner')
            : context.env.DB.prepare(
                'UPDATE profiles SET is_active = 1, blocked_reason = NULL, blocked_by = NULL, blocked_at = NULL, cascade_blocked_by = NULL, updated_at = ? WHERE id = ?',
              ).bind(now, uid),
        );
      if (stmts.length > 0) await context.env.DB.batch(stmts);
      return json({ ok: true, affected: stmts.length });
    }

    if (action === 'set_branch_rate') {
      const targetUserId = String(body.targetUserId || '');
      await assertSubtreeAccess(context, auth.profile, targetUserId);
      const rate = body.ratePerKey === null || body.ratePerKey === undefined ? null : Math.max(0, Number(body.ratePerKey));
      const notes = String(body.notes || '');
      await context.env.DB.prepare(
        `INSERT INTO user_payment_rates (user_id, rate_per_key, currency, billing_cycle, notes, updated_by, updated_at)
         VALUES (?, ?, 'INR', 'per_key', ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET rate_per_key = excluded.rate_per_key, notes = excluded.notes, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
      )
        .bind(targetUserId, rate, notes, auth.profile.id, now)
        .run();
      return json({ ok: true });
    }

    if (action === 'record_payment') {
      const targetUserId = String(body.targetUserId || '');
      await assertSubtreeAccess(context, auth.profile, targetUserId);
      const amountPaid = Number(body.amountPaid ?? 0);
      if (amountPaid <= 0) return err('amountPaid must be greater than 0.', 400);
      const notes = String(body.notes || '');
      const settlementId = crypto.randomUUID();
      await context.env.DB.batch([
        context.env.DB.prepare('UPDATE quota_accounts SET total_paid = total_paid + ?, updated_at = ? WHERE user_id = ?').bind(
          amountPaid,
          now,
          targetUserId,
        ),
        context.env.DB.prepare(
          'INSERT INTO payment_settlements (id, user_id, recorded_by, amount_paid, rate_applied, keys_credited, previous_due_amount, notes, created_at) VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)',
        ).bind(settlementId, targetUserId, auth.profile.id, amountPaid, notes, now),
      ]);
      return json({ ok: true, id: settlementId });
    }

    return err(`Unsupported action: ${action}`, 400);
  } catch (e) {
    return err((e as Error).message || 'Update failed.', 400);
  }
}

export async function onRequestDelete(context: PagesContext): Promise<Response> {
  const auth = await getAuthContext(context.request, context.env);
  if (!auth) return err('Unauthorized', 401);
  if (auth.profile.role !== 'owner') return err('Only Owner can delete users.', 403);

  try {
    const body = (await context.request.json()) as { targetUserId?: string; reason?: string };
    const targetUserId = String(body.targetUserId || '');
    if (!targetUserId) return err('targetUserId is required.', 400);
    const target = await context.env.DB.prepare('SELECT * FROM profiles WHERE id = ?').bind(targetUserId).first<DbProfile>();
    if (!target) return err('Target user not found.', 404);
    if (target.role === 'owner') return err('Cannot delete Owner account.', 400);

    const subtreeIds = await getSubtreeUserIds(context.env.DB, targetUserId);
    const placeholders = subtreeIds.map(() => '?').join(',');

    // Delete in reverse hierarchy order to satisfy foreign keys
    await context.env.DB.prepare(
      `DELETE FROM license_keys WHERE assigned_to IN (${placeholders}) OR created_by IN (${placeholders})`,
    )
      .bind(...subtreeIds, ...subtreeIds)
      .run();

    for (const uid of [...subtreeIds].reverse()) {
      await context.env.DB.prepare('DELETE FROM profiles WHERE id = ?').bind(uid).run();
    }

    await context.env.DB.prepare(
      'INSERT INTO system_audit_logs (actor_id, action, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
      .bind(auth.profile.id, 'CASCADE_DELETE_USER', 'profile', targetUserId, JSON.stringify({ deleted_users: subtreeIds.length, reason: body.reason || '' }), nowIso())
      .run();

    return json({ ok: true, deleted_users: subtreeIds.length });
  } catch (e) {
    return err((e as Error).message || 'Delete failed.', 400);
  }
}
