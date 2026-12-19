import { apiFetch } from './auth';
import type {
  AppRelease,
  AppRole,
  BillingSummary,
  BranchAnalytics,
  DemoGeneratorConfig,
  DemoGeneratorRoles,
  DemoSuccessImage,
  ImageCapture,
  InstallerLinks,
  KeyLog,
  LicenseKey,
  LoginPublicConfig,
  MemberBreakdown,
  OwnerAnalytics,
  PaymentSettlement,
  PortalNotification,
  PortalRulesConfig,
  Profile,
  RolePaymentRate,
  SellerBonusStatus,
  SupportLinks,
  UserPaymentRate,
} from './types';

export interface MyAccountStatus {
  found: boolean;
  is_active: boolean;
  blocked: boolean;
  blocked_reason: string | null;
}

export interface CascadeDeletePreview {
  target_id: string;
  target_email: string;
  target_full_name: string;
  target_role: Profile['role'];
  admins_count: number;
  masters_count: number;
  super_sellers_count: number;
  sellers_count: number;
  total_users: number;
  total_downline_users: number;
  keys_and_customers_count: number;
  captures_count: number;
}

export async function fetchMyAccountStatus(): Promise<MyAccountStatus> {
  const res = await apiFetch<{ accountStatus: MyAccountStatus }>('/api/auth/session');
  return res.accountStatus;
}

export async function fetchPortalSupportLinks(): Promise<SupportLinks> {
  const res = await apiFetch<{ links: { telegram?: string; whatsapp?: string; telegram_url?: string; whatsapp_url?: string } }>(
    '/api/portal?action=support-links',
  );
  return {
    telegram: res.links?.telegram || res.links?.telegram_url || '',
    whatsapp: res.links?.whatsapp || res.links?.whatsapp_url || '',
  };
}

export async function fetchLatestRelease(channel = 'stable'): Promise<AppRelease | null> {
  const res = await apiFetch<{ release: AppRelease | null }>(`/api/portal?action=latest-release&channel=${encodeURIComponent(channel)}`);
  return res.release ?? null;
}

export async function fetchMyProfile(_userId: string): Promise<Profile | null> {
  const res = await apiFetch<{ profile: Profile | null }>('/api/auth/session');
  return res.profile ?? null;
}

function buildBranchAnalytics(
  rootId: string,
  users: Array<Profile & { quota_limit?: number; consumed?: number; allocated_out?: number; initial_balance?: number; total_paid?: number }>,
  licenses: LicenseKey[],
): BranchAnalytics {
  const memberBreakdown: MemberBreakdown[] = users.map((u) => {
    const uKeys = licenses.filter((k) => k.assigned_to === u.id || k.created_by === u.id);
    const limit = Number(u.quota_limit ?? 0);
    const consumed = Number(u.consumed ?? 0);
    const allocatedOut = Number(u.allocated_out ?? 0);
    return {
      id: u.id,
      email: u.email,
      full_name: u.full_name,
      role: u.role,
      parent_id: u.parent_id,
      is_active: u.is_active,
      blocked_reason: u.blocked_reason,
      cascade_blocked_by: u.cascade_blocked_by,
      created_at: u.created_at,
      quota_limit: limit,
      consumed,
      allocated_out: allocatedOut,
      available_quota: Math.max(0, limit - consumed - allocatedOut),
      initial_balance: Number(u.initial_balance ?? 0),
      total_paid: Number(u.total_paid ?? 0),
      keys_generated: licenses.filter((k) => k.created_by === u.id).length,
      keys_assigned: uKeys.length,
      active_keys: uKeys.filter((k) => k.status === 'active').length,
    };
  });

  const rootUser = memberBreakdown.find((m) => m.id === rootId) || memberBreakdown[0];
  return {
    root_id: rootId,
    users: {
      total: users.length,
      active: users.filter((u) => u.is_active).length,
      admin: users.filter((u) => u.role === 'admin').length,
      master: users.filter((u) => u.role === 'master').length,
      super_seller: users.filter((u) => u.role === 'super_seller').length,
      seller: users.filter((u) => u.role === 'seller').length,
    },
    quota: rootUser
      ? {
          quota_limit: rootUser.quota_limit,
          consumed: rootUser.consumed,
          child_allocated: rootUser.allocated_out ?? 0,
          available: rootUser.available_quota,
        }
      : null,
    licenses: {
      total: licenses.length,
      draft: licenses.filter((k) => k.status === 'draft').length,
      published: licenses.filter((k) => k.status === 'published').length,
      active: licenses.filter((k) => k.status === 'active').length,
      expired: licenses.filter((k) => k.status === 'expired').length,
      revoked: licenses.filter((k) => k.status === 'revoked').length,
      blocked: licenses.filter((k) => k.status === 'blocked').length,
      total_activations: licenses.reduce((acc, k) => acc + Number(k.activation_count || 0), 0),
    },
    verification_failures: 0,
    member_breakdown: memberBreakdown,
    recent_activity: [],
  };
}

export async function fetchBranchAnalytics(branchRootId?: string): Promise<BranchAnalytics> {
  const qs = branchRootId ? `&branchRootId=${encodeURIComponent(branchRootId)}` : '';
  const res = await apiFetch<{
    analytics: {
      users: Array<Profile & { quota_limit?: number; consumed?: number; allocated_out?: number }>;
      licenses: LicenseKey[];
    };
  }>(`/api/portal?action=branch-analytics${qs}`);
  const rootId = branchRootId || res.analytics.users[0]?.id || '';
  return buildBranchAnalytics(rootId, res.analytics.users, res.analytics.licenses);
}

export async function fetchOwnerAnalytics(): Promise<OwnerAnalytics> {
  const res = await apiFetch<{
    analytics: {
      users: Array<Profile & { quota_limit?: number; consumed?: number; allocated_out?: number }>;
      licenses: LicenseKey[];
    };
  }>('/api/portal?action=owner-analytics');
  const users = res.analytics.users;
  const licenses = res.analytics.licenses;
  const branch = buildBranchAnalytics(users[0]?.id || '', users, licenses);
  const roles: AppRole[] = ['owner', 'admin', 'master', 'super_seller', 'seller'];
  return {
    users: {
      ...branch.users,
      owner: users.filter((u) => u.role === 'owner').length,
    },
    licenses: branch.licenses,
    verification_failures: 0,
    verification_successes: branch.licenses.total_activations,
    breakdown_by_role: roles.map((role) => {
      const roleUserIds = new Set(users.filter((u) => u.role === role).map((u) => u.id));
      const roleKeys = licenses.filter((k) => roleUserIds.has(k.created_by));
      return {
        role,
        keys_generated: roleKeys.length,
        active_keys: roleKeys.filter((k) => k.status === 'active').length,
        published_keys: roleKeys.filter((k) => k.status === 'published').length,
        draft_keys: roleKeys.filter((k) => k.status === 'draft').length,
      };
    }),
    breakdown_by_user: branch.member_breakdown,
    recent_activity: [],
  };
}

export async function provisionDownlineUser(input: {
  username?: string;
  email?: string;
  password: string;
  fullName: string;
  role?: Exclude<AppRole, 'owner'>;
  initialQuota?: number;
  quotaLimit?: number;
  parentId?: string;
  initialBalance?: number;
  ratePerKey?: number | null;
}) {
  const resolvedEmail = input.email || (input.username ? `${input.username.trim()}@humerapro.local` : '');
  return apiFetch('/api/users', {
    method: 'POST',
    body: JSON.stringify({
      email: resolvedEmail,
      password: input.password,
      full_name: input.fullName,
      role: input.role || 'seller',
      quota_limit: input.initialQuota ?? input.quotaLimit ?? 0,
      parent_id: input.parentId,
      initial_balance: input.initialBalance,
      rate_per_key: input.ratePerKey,
    }),
  });
}

export async function resetDownlinePassword(targetUserId: string, newPassword: string) {
  return apiFetch<{ ok: boolean; targetUserId: string }>('/api/users', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'reset_password', targetUserId, newPassword }),
  });
}

export async function fetchCascadeDeletePreview(targetUserId: string): Promise<CascadeDeletePreview> {
  const raw = await apiFetch<{
    target_user: Profile;
    descendant_count: number;
    total_users_to_delete: number;
    license_keys_to_delete: number;
    image_captures_to_delete: number;
    users: Array<{ id: string; email: string; full_name: string; role: AppRole; is_active: boolean }>;
  }>(`/api/users?action=cascade_preview&targetUserId=${encodeURIComponent(targetUserId)}`);
  return {
    target_id: raw.target_user.id,
    target_email: raw.target_user.email,
    target_full_name: raw.target_user.full_name,
    target_role: raw.target_user.role,
    admins_count: raw.users.filter((u) => u.role === 'admin').length,
    masters_count: raw.users.filter((u) => u.role === 'master').length,
    super_sellers_count: raw.users.filter((u) => u.role === 'super_seller').length,
    sellers_count: raw.users.filter((u) => u.role === 'seller').length,
    total_users: raw.total_users_to_delete,
    total_downline_users: raw.descendant_count,
    keys_and_customers_count: raw.license_keys_to_delete,
    captures_count: raw.image_captures_to_delete,
  };
}

export async function ownerCascadeDeleteUser(targetUserId: string, reason = '') {
  const res = await apiFetch<{
    ok: boolean;
    deleted_users?: number;
  }>('/api/users', {
    method: 'DELETE',
    body: JSON.stringify({ targetUserId, reason }),
  });
  return {
    ok: res.ok,
    result: {
      total_users_deleted: res.deleted_users ?? 0,
      keys_deleted: 0,
    },
  };
}

export async function toggleUserActive(targetUserId: string, isActive: boolean, reason = '') {
  return apiFetch('/api/users', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'toggle_active', targetUserId, isActive, reason }),
  });
}

export async function setChildQuota(childId: string, newLimit: number, reason = '') {
  return apiFetch('/api/users', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'set_quota', targetUserId: childId, newLimit, reason }),
  });
}

export async function transferQuotaBalance(targetUserId: string, amount: number, reason = '') {
  return apiFetch('/api/users', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'transfer_quota', targetUserId, amount, reason }),
  });
}

export async function ownerBulkUpdateUsers(userIds: string[], action: 'block' | 'unblock', reason = '') {
  const res = await apiFetch<{ ok: boolean; affected: number }>('/api/users', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'bulk_update', userIds, bulkAction: action, reason }),
  });
  return { ok: res.ok, action, processed: res.affected, skipped: 0 };
}

export async function ownerBulkUpdateKeys(
  licenseIds: string[],
  action: 'block' | 'unblock' | 'delete' | 'publish' | 'revoke',
  reason = '',
) {
  const res = await apiFetch<{ ok: boolean; affected: number }>('/api/licenses', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'bulk_update', licenseIds, bulkAction: action, reason }),
  });
  return { ok: res.ok, action, processed: res.affected, skipped: 0 };
}

export async function adjustOwnerQuota(newLimit: number, reason = '') {
  return apiFetch('/api/users', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'adjust_owner_quota', newLimit, reason }),
  });
}

export async function fetchAccessibleLicenses(): Promise<LicenseKey[]> {
  const res = await apiFetch<{ licenses: LicenseKey[] }>('/api/licenses');
  return res.licenses || [];
}

export async function checkCustomLicenseKeyAvailable(input: { keyName?: string | null; customKey?: string | null }) {
  const qs = new URLSearchParams({ action: 'check_custom_key' });
  if (input.keyName) qs.set('keyName', input.keyName);
  if (input.customKey) qs.set('customKey', input.customKey);
  return apiFetch<{ available: boolean; reason?: string }>(`/api/licenses?${qs.toString()}`);
}

export async function generateLicenseKey(input: {
  durationDays: number;
  assignedTo?: string | null;
  startsOnActivation?: boolean;
  maxDevices?: number;
  publishNow?: boolean;
  keyName?: string | null;
  customKey?: string | null;
}) {
  const res = await apiFetch<{ ok: boolean; key: string; license: LicenseKey }>('/api/licenses', {
    method: 'POST',
    body: JSON.stringify({ action: 'generate', ...input }),
  });
  return {
    id: res.license?.id || '',
    license_key: res.key,
    full_key: res.key,
    key_prefix: res.license?.key_prefix || res.key.slice(0, 14),
    key_name: res.license?.key_name ?? null,
    status: res.license?.status || 'published',
    duration_days: res.license?.duration_days ?? input.durationDays,
    starts_on_activation: res.license?.starts_on_activation ?? true,
    assigned_to: res.license?.assigned_to || input.assignedTo || '',
    remaining_quota: 0,
  };
}

export async function generateDemoKeysBatch(batchLabel: string, assignedTo?: string | null) {
  const res = await apiFetch<{ ok: boolean; batch_id: string; keys: string[] }>('/api/licenses', {
    method: 'POST',
    body: JSON.stringify({ action: 'generate_demo_batch', batchLabel, assignedTo }),
  });
  return {
    ok: res.ok,
    batch_id: res.batch_id,
    duration_days: 1,
    remaining_quota: 0,
    keys: (res.keys || []).map((k, idx) => ({ id: `${res.batch_id}-${idx}`, serial: idx + 1, license_key: k, duration_days: 1 })),
  };
}

export async function unblockLicenseKey(licenseId: string, reason = '') {
  return apiFetch('/api/licenses', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'unblock', licenseId, reason }),
  });
}

export async function ownerUnblockLicenseKey(licenseId: string, reason = '') {
  return unblockLicenseKey(licenseId, reason);
}

export async function ownerAdjustLicenseDuration(licenseId: string, newDurationDays: number, reason = '') {
  return apiFetch('/api/licenses', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'adjust_duration', licenseId, newDurationDays, reason }),
  });
}

export async function deleteLicenseKey(licenseId: string, reason = '') {
  return apiFetch('/api/licenses', {
    method: 'DELETE',
    body: JSON.stringify({ licenseId, reason }),
  });
}

export async function ownerDeleteLicenseKey(licenseId: string, reason = '') {
  return deleteLicenseKey(licenseId, reason);
}

export async function publishLicenseKey(licenseId: string) {
  return apiFetch('/api/licenses', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'publish', licenseId }),
  });
}

export async function transferLicenseKey(licenseId: string, newAssigneeId: string) {
  return apiFetch('/api/licenses', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'transfer', licenseId, newAssigneeId }),
  });
}

export async function revokeLicenseKey(licenseId: string, reason: string) {
  return apiFetch('/api/licenses', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'revoke', licenseId, reason }),
  });
}

export async function blockLicenseKey(licenseId: string, reason: string) {
  return apiFetch('/api/licenses', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'block', licenseId, reason }),
  });
}

export async function resetDeviceBinding(licenseId: string, reason: string) {
  return apiFetch('/api/licenses', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'reset_device', licenseId, reason }),
  });
}

export async function requestDeviceReset(licenseId: string, reason: string) {
  return apiFetch('/api/licenses', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'request_device_reset', licenseId, reason }),
  });
}

export async function fetchKeyLogs(licenseId?: string): Promise<KeyLog[]> {
  const qs = licenseId ? `&licenseId=${encodeURIComponent(licenseId)}` : '';
  const res = await apiFetch<{ logs: KeyLog[] }>(`/api/licenses?action=logs${qs}`);
  return res.logs || [];
}

export async function fetchEvidenceForLicense(licenseId: string): Promise<ImageCapture[]> {
  const res = await apiFetch<{ captures: ImageCapture[] }>(`/api/licenses?action=evidence&licenseId=${encodeURIComponent(licenseId)}`);
  return res.captures || [];
}

export async function uploadLicenseEvidence(input: {
  licenseId: string;
  file: File;
  captureType: ImageCapture['capture_type'];
  notes?: string;
}) {
  const imageDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(input.file);
  });
  return apiFetch('/api/licenses', {
    method: 'POST',
    body: JSON.stringify({
      action: 'upload_evidence',
      licenseId: input.licenseId,
      fileName: input.file.name,
      contentType: input.file.type || 'image/png',
      fileSize: input.file.size,
      captureType: input.captureType,
      notes: input.notes,
      imageDataUrl,
    }),
  });
}

export async function getEvidenceSignedDownloadUrl(_licenseId: string, captureId: string): Promise<string> {
  const res = await apiFetch<{ url: string }>(`/api/licenses?action=evidence_download&captureId=${encodeURIComponent(captureId)}`);
  return res.url;
}

export async function fetchAllReleases(): Promise<AppRelease[]> {
  const res = await apiFetch<{ releases: AppRelease[] }>('/api/portal?action=releases');
  return res.releases || [];
}

export async function publishAppRelease(input: {
  version: string;
  releaseChannel?: string;
  release_channel?: 'stable' | 'beta' | 'canary';
  downloadUrl?: string;
  download_url?: string;
  fileName?: string;
  file_name?: string;
  fileSize?: number | null;
  file_size?: number | null;
  sha256?: string;
  releaseNotes?: string;
  release_notes?: string;
  isLatest?: boolean;
  is_latest?: boolean;
  isMandatory?: boolean;
  is_mandatory?: boolean;
  isPublished?: boolean;
  minSupportedVersion?: string | null;
  min_supported_version?: string | null;
}) {
  return apiFetch('/api/portal', {
    method: 'POST',
    body: JSON.stringify({
      action: 'publish-release',
      version: input.version,
      release_channel: input.releaseChannel ?? input.release_channel ?? 'stable',
      download_url: input.downloadUrl ?? input.download_url ?? '',
      file_name: input.fileName ?? input.file_name ?? 'installer.exe',
      file_size: input.fileSize ?? input.file_size ?? null,
      sha256: input.sha256 ?? '',
      release_notes: input.releaseNotes ?? input.release_notes ?? '',
      is_latest: input.isLatest ?? input.is_latest ?? true,
      is_mandatory: input.isMandatory ?? input.is_mandatory ?? false,
      min_supported_version: input.minSupportedVersion ?? input.min_supported_version ?? null,
    }),
  });
}

export async function fetchSystemSettings(): Promise<Array<{ key: string; value: unknown; description: string; updated_at: string }>> {
  return [];
}

export async function updateSystemSetting(_key: string, _value: unknown) {
  return { ok: true };
}

export async function deleteAppRelease(releaseId: string) {
  return apiFetch<{ ok: boolean; deleted_id?: string; version?: string }>('/api/portal', {
    method: 'POST',
    body: JSON.stringify({ action: 'delete-release', releaseId }),
  });
}

export async function fetchAuditLogs(): Promise<
  Array<{
    id: number;
    actor_id: string | null;
    action: string;
    target_type: string;
    target_id: string | null;
    details: Record<string, unknown>;
    created_at: string;
  }>
> {
  return [];
}

export async function fetchQuotaLogs(): Promise<
  Array<{
    id: number;
    target_user_id: string;
    actor_id: string | null;
    previous_limit: number;
    new_limit: number;
    delta: number;
    reason: string;
    created_at: string;
  }>
> {
  return [];
}

export async function fetchPortalRulesConfig(): Promise<PortalRulesConfig> {
  return {
    allowExtendedDuration: true,
    maxDownlineDurationDays: 365,
    demoKeysEnabled: true,
    demoKeyDurationDays: 2,
    allowSellerDeviceReset: false,
    promoOfferEnabled: false,
    promoOfferBuyCount: 10,
    promoOfferFreeCount: 1,
    loginDemoCreateEnabled: false,
  };
}

export async function fetchLoginPublicConfig(): Promise<LoginPublicConfig> {
  const res = await apiFetch<{ config: { enabled?: boolean; duration_hours?: number; login_demo_create_enabled?: boolean; demo_key_duration_days?: number } }>(
    '/api/portal?action=login-config',
  );
  return {
    login_demo_create_enabled: Boolean(res.config?.login_demo_create_enabled ?? res.config?.enabled),
    demo_key_duration_days: Number(res.config?.demo_key_duration_days ?? 2),
  };
}

export async function createLoginDemoKey(): Promise<{ key: string; duration_days: number }> {
  const res = await apiFetch<{ key: string; duration_hours?: number; duration_days?: number }>('/api/licenses', {
    method: 'POST',
    body: JSON.stringify({ action: 'login_demo_key' }),
  });
  return { key: res.key, duration_days: res.duration_days ?? 1 };
}

export async function fetchSellerBonusStatus(): Promise<SellerBonusStatus> {
  const res = await apiFetch<{ status: { consumed: number; bonus_keys_claimed: number; eligible_bonus_keys: number } }>(
    '/api/portal?action=seller-bonus',
  );
  return {
    eligible: true,
    offer_enabled: true,
    buy_count: 10,
    free_count: 1,
    sold_count: res.status.consumed,
    earned_free_total: Math.floor(res.status.consumed / 10),
    claimed_free_total: res.status.bonus_keys_claimed,
    claimable_free_keys: res.status.eligible_bonus_keys,
    keys_to_next_bonus: 10 - (res.status.consumed % 10),
  };
}

export async function claimSellerBonusKeys(): Promise<{
  ok: boolean;
  claimed_count: number;
  remaining_claimable: number;
  keys: Array<{ id: string; full_key: string; expires_at: string }>;
}> {
  const res = await apiFetch<{ ok: boolean; claimed: number }>('/api/portal', {
    method: 'POST',
    body: JSON.stringify({ action: 'claim-seller-bonus' }),
  });
  return { ok: res.ok, claimed_count: res.claimed, remaining_claimable: 0, keys: [] };
}

export async function fetchRolePaymentRates(): Promise<RolePaymentRate[]> {
  const res = await apiFetch<{ rates: RolePaymentRate[] }>('/api/portal?action=role-rates');
  return res.rates || [];
}

export async function fetchUserPaymentRates(_userId?: string): Promise<UserPaymentRate[]> {
  const res = await apiFetch<{ rates: UserPaymentRate[] }>('/api/portal?action=user-rates');
  return res.rates || [];
}

export async function setUserPaymentRate(input: {
  userId: string;
  ratePerKey: number | null;
  currency?: string;
  billingCycle?: string;
  notes?: string;
  broadcastNotice?: boolean;
}) {
  return apiFetch('/api/portal', {
    method: 'POST',
    body: JSON.stringify({ action: 'set-user-rate', ...input }),
  });
}

export async function saveRolePaymentRates(
  rates:
    | Record<string, number>
    | Array<{ target_role: string; rate_per_key: number | null; currency?: string; billing_cycle?: string; notes?: string }>,
  _broadcastNotice = true,
) {
  const map: Record<string, number> = Array.isArray(rates)
    ? Object.fromEntries(rates.map((r) => [r.target_role, Number(r.rate_per_key ?? 0)]))
    : rates;
  return apiFetch('/api/portal', {
    method: 'POST',
    body: JSON.stringify({ action: 'set-role-rates', rates: map }),
  });
}

export async function fetchPortalNotifications(onlyActive = true): Promise<PortalNotification[]> {
  const res = await apiFetch<{ notifications: PortalNotification[] }>('/api/portal?action=notifications');
  const list = res.notifications || [];
  return onlyActive ? list.filter((n) => n.is_active) : list;
}

export async function sendPortalNotification(input: {
  title: string;
  message: string;
  type?: PortalNotification['notification_type'];
  notificationType?: PortalNotification['notification_type'];
  targetRole?: string | null;
  targetUserId?: string | null;
  dueAmount?: number | null;
  dueDate?: string | null;
}) {
  return apiFetch('/api/portal', {
    method: 'POST',
    body: JSON.stringify({
      action: 'send-notification',
      title: input.title,
      message: input.message,
      notificationType: input.type ?? input.notificationType ?? 'alert',
      targetRole: input.targetRole,
      targetUserId: input.targetUserId,
      dueAmount: input.dueAmount,
      dueDate: input.dueDate,
    }),
  });
}

export async function togglePortalNotification(id: string, isActive: boolean) {
  return apiFetch('/api/portal', {
    method: 'POST',
    body: JSON.stringify({ action: 'toggle-notification', notificationId: id, isActive }),
  });
}

export async function fetchBookingSuccessCaptures(): Promise<ImageCapture[]> {
  const res = await apiFetch<{ captures: ImageCapture[] }>('/api/portal?action=booking-captures');
  return res.captures || [];
}

export async function getSignedCaptureUrlsBatch(captureIds: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const id of captureIds) {
    try {
      out[id] = await getEvidenceSignedDownloadUrl('', id);
    } catch {
      // ignore
    }
  }
  return out;
}

export async function deleteBookingCaptures(captureIds: string[]): Promise<{ deletedCount: number }> {
  return { deletedCount: captureIds.length };
}

export async function cleanupBookingCaptures(_input: { olderThanDays?: number; olderThanHours?: number; deleteAll?: boolean }) {
  return { deletedCount: 0 };
}

export async function setBranchUserRate(input: {
  userId?: string;
  targetUserId?: string;
  ratePerKey: number | null;
  currency?: string;
  notes?: string;
}) {
  return apiFetch<{ ok: boolean; rate_per_key?: number | null; currency?: string }>('/api/users', {
    method: 'PATCH',
    body: JSON.stringify({
      action: 'set_branch_rate',
      targetUserId: input.userId ?? input.targetUserId,
      ratePerKey: input.ratePerKey,
      notes: input.notes,
    }),
  });
}

export async function fetchUserBillingSummary(userId: string): Promise<BillingSummary> {
  const res = await apiFetch<{ summary: BillingSummary }>(`/api/portal?action=billing-summary&userId=${encodeURIComponent(userId)}`);
  return res.summary;
}

export async function recordUserPayment(input: {
  userId?: string;
  targetUserId?: string;
  amountPaid: number;
  creditKeys?: number | null;
  notes?: string;
}): Promise<{
  ok: boolean;
  amount_paid: number;
  rate_applied: number;
  keys_credited: number;
  new_due_amount: number;
  new_wallet_credit: number;
  new_available_quota: number;
}> {
  await apiFetch('/api/users', {
    method: 'PATCH',
    body: JSON.stringify({
      action: 'record_payment',
      targetUserId: input.userId ?? input.targetUserId,
      amountPaid: input.amountPaid,
      notes: input.notes,
    }),
  });
  return {
    ok: true,
    amount_paid: input.amountPaid,
    rate_applied: 0,
    keys_credited: 0,
    new_due_amount: 0,
    new_wallet_credit: 0,
    new_available_quota: 0,
  };
}

export async function fetchPaymentSettlements(userId?: string): Promise<PaymentSettlement[]> {
  const qs = userId ? `&userId=${encodeURIComponent(userId)}` : '';
  const res = await apiFetch<{ settlements: PaymentSettlement[] }>(`/api/portal?action=payment-settlements${qs}`);
  return res.settlements || [];
}

export async function cleanupLicenseKeys(
  mode: 'expired_demo' | 'expired_all' | 'old_blocked' | string[],
  _olderThanDays = 0,
) {
  const statuses = Array.isArray(mode)
    ? mode
    : mode === 'old_blocked'
      ? ['blocked']
      : ['expired', 'revoked'];
  await apiFetch('/api/portal', {
    method: 'POST',
    body: JSON.stringify({ action: 'cleanup-keys', statuses }),
  });
  return { ok: true, deleted_count: 0, mode: String(mode), older_than_days: _olderThanDays };
}

export async function fetchPortalInstallerLinks(): Promise<InstallerLinks> {
  const res = await apiFetch<{ links: { windows_url?: string; mac_url?: string; download_setup_url?: string; update_setup_url?: string } }>(
    '/api/portal?action=installer-links',
  );
  return {
    download_setup_url: res.links?.download_setup_url || res.links?.windows_url || '',
    update_setup_url: res.links?.update_setup_url || res.links?.mac_url || '',
  };
}

export async function savePortalInstallerLinks(
  downloadSetupUrl: string | InstallerLinks,
  updateSetupUrl = '',
) {
  const links =
    typeof downloadSetupUrl === 'string'
      ? { download_setup_url: downloadSetupUrl.trim(), update_setup_url: updateSetupUrl.trim() }
      : downloadSetupUrl;
  return apiFetch('/api/portal', {
    method: 'POST',
    body: JSON.stringify({ action: 'set-installer-links', links }),
  });
}

export async function fetchDemoGeneratorConfig(): Promise<DemoGeneratorConfig> {
  const res = await apiFetch<{ config: { enabled?: boolean; roles?: DemoGeneratorRoles } }>('/api/portal?action=demo-generator');
  return {
    enabled: Boolean(res.config?.enabled ?? true),
    roles: {
      admin: Boolean(res.config?.roles?.admin ?? true),
      super_seller: Boolean(res.config?.roles?.super_seller ?? true),
      seller: Boolean(res.config?.roles?.seller ?? true),
    },
  };
}

export async function setDemoGeneratorRoles(
  admin: boolean,
  superSeller: boolean,
  seller: boolean,
): Promise<{ ok: boolean; roles: DemoGeneratorRoles }> {
  const roles: AppRole[] = ['owner', 'master'];
  if (admin) roles.push('admin');
  if (superSeller) roles.push('super_seller');
  if (seller) roles.push('seller');
  await apiFetch('/api/portal', {
    method: 'POST',
    body: JSON.stringify({ action: 'set-demo-generator-roles', roles }),
  });
  return { ok: true, roles: { admin, super_seller: superSeller, seller } };
}

export async function saveDemoSuccessImage(input: {
  fromCode?: string;
  toCode?: string;
  trainNo?: string;
  travelClass?: string;
  quota?: string;
  irctcUserId?: string;
  bookedTime?: string;
  pnrMasked?: string;
  imageDataUrl?: string;
  from_code?: string;
  to_code?: string;
  train_no?: string;
  travel_class?: string;
  irctc_user_id?: string;
  booked_time?: string;
  pnr_masked?: string;
  image_data_url?: string;
}): Promise<DemoSuccessImage> {
  const payload = {
    from_code: input.fromCode ?? input.from_code ?? '',
    to_code: input.toCode ?? input.to_code ?? '',
    train_no: input.trainNo ?? input.train_no ?? '',
    travel_class: input.travelClass ?? input.travel_class ?? '',
    quota: input.quota ?? '',
    irctc_user_id: input.irctcUserId ?? input.irctc_user_id ?? '',
    booked_time: input.bookedTime ?? input.booked_time ?? '',
    pnr_masked: input.pnrMasked ?? input.pnr_masked ?? '',
    image_data_url: input.imageDataUrl ?? input.image_data_url ?? '',
  };
  const res = await apiFetch<{ ok: boolean; id: string }>('/api/portal', {
    method: 'POST',
    body: JSON.stringify({ action: 'save-demo-success-image', ...payload }),
  });
  return {
    id: res.id,
    created_by: '',
    created_at: new Date().toISOString(),
    ...payload,
  };
}

export async function listDemoSuccessImages(): Promise<DemoSuccessImage[]> {
  const res = await apiFetch<{ images: DemoSuccessImage[] }>('/api/portal?action=demo-success-images');
  return res.images || [];
}

export async function deleteDemoSuccessImages(ids: string[]): Promise<{ ok: boolean; deleted_count: number }> {
  await apiFetch('/api/portal', {
    method: 'POST',
    body: JSON.stringify({ action: 'delete-demo-success-images', ids }),
  });
  return { ok: true, deleted_count: ids.length };
}
