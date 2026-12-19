-- 0001_init.sql
-- Complete Cloudflare D1 (SQLite) schema for TATKAL PRO / HUMERA PRO portal & licensing backend.

PRAGMA foreign_keys = ON;

-- 1. Profiles & Auth (5-tier hierarchy: owner -> admin -> master -> super_seller -> seller)
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'master', 'super_seller', 'seller')),
  parent_id TEXT REFERENCES profiles(id) ON DELETE RESTRICT,
  is_active INTEGER NOT NULL DEFAULT 1,
  blocked_reason TEXT,
  blocked_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  blocked_at TEXT,
  cascade_blocked_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS profiles_single_owner_uidx ON profiles(role) WHERE role = 'owner';
CREATE INDEX IF NOT EXISTS profiles_parent_id_idx ON profiles(parent_id);
CREATE INDEX IF NOT EXISTS profiles_role_idx ON profiles(role);
CREATE INDEX IF NOT EXISTS profiles_is_active_idx ON profiles(is_active);

-- 2. Sessions (signed token tracking & logout revocation)
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at);

-- 3. Quota accounts & wallet
CREATE TABLE IF NOT EXISTS quota_accounts (
  user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  quota_limit INTEGER NOT NULL DEFAULT 0 CHECK (quota_limit >= 0),
  consumed INTEGER NOT NULL DEFAULT 0 CHECK (consumed >= 0),
  allocated_out INTEGER NOT NULL DEFAULT 0 CHECK (allocated_out >= 0),
  initial_balance REAL NOT NULL DEFAULT 0 CHECK (initial_balance >= 0),
  total_paid REAL NOT NULL DEFAULT 0 CHECK (total_paid >= 0),
  deleted_billable_keys INTEGER NOT NULL DEFAULT 0 CHECK (deleted_billable_keys >= 0),
  bonus_keys_claimed INTEGER NOT NULL DEFAULT 0 CHECK (bonus_keys_claimed >= 0),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 4. License keys
CREATE TABLE IF NOT EXISTS license_keys (
  id TEXT PRIMARY KEY,
  key_prefix TEXT NOT NULL,
  full_key TEXT,
  key_name TEXT,
  created_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  assigned_to TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'active', 'expired', 'revoked', 'blocked')),
  duration_days INTEGER NOT NULL CHECK (duration_days > 0 AND duration_days <= 3650),
  starts_on_activation INTEGER NOT NULL DEFAULT 1,
  published_at TEXT,
  activated_at TEXT,
  expires_at TEXT,
  hwid_hash TEXT,
  device_name TEXT,
  max_devices INTEGER NOT NULL DEFAULT 1 CHECK (max_devices >= 1 AND max_devices <= 10),
  activation_count INTEGER NOT NULL DEFAULT 0 CHECK (activation_count >= 0),
  revoked_at TEXT,
  revoked_reason TEXT,
  blocked_by_user_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  blocked_by_role TEXT,
  blocked_at TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  demo_batch_id TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS license_keys_created_by_idx ON license_keys(created_by);
CREATE INDEX IF NOT EXISTS license_keys_assigned_to_idx ON license_keys(assigned_to);
CREATE INDEX IF NOT EXISTS license_keys_status_idx ON license_keys(status);
CREATE INDEX IF NOT EXISTS license_keys_hwid_hash_idx ON license_keys(hwid_hash);
CREATE INDEX IF NOT EXISTS license_keys_expires_at_idx ON license_keys(expires_at);
CREATE INDEX IF NOT EXISTS license_keys_created_at_idx ON license_keys(created_at DESC);

-- 5. License secrets (hashed keys for verification)
CREATE TABLE IF NOT EXISTS license_secrets (
  license_id TEXT PRIMARY KEY REFERENCES license_keys(id) ON DELETE CASCADE,
  key_hash TEXT NOT NULL UNIQUE,
  format_template TEXT NOT NULL DEFAULT 'HUMERA-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX',
  legacy_migrated INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 6. Key logs
CREATE TABLE IF NOT EXISTS key_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  license_id TEXT REFERENCES license_keys(id) ON DELETE CASCADE,
  actor_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '{}',
  ip_address TEXT,
  device_name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS key_logs_license_id_idx ON key_logs(license_id, created_at DESC);
CREATE INDEX IF NOT EXISTS key_logs_actor_id_idx ON key_logs(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS key_logs_event_type_idx ON key_logs(event_type, created_at DESC);

-- 7. Image captures (license-scoped evidence)
CREATE TABLE IF NOT EXISTS image_captures (
  id TEXT PRIMARY KEY,
  license_id TEXT NOT NULL REFERENCES license_keys(id) ON DELETE CASCADE,
  uploaded_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  file_size INTEGER NOT NULL CHECK (file_size > 0 AND file_size <= 10485760),
  capture_type TEXT NOT NULL CHECK (
    capture_type IN (
      'booking_success',
      'verification_screenshot',
      'activation_evidence',
      'failure_evidence',
      'device_record',
      'note_attachment'
    )
  ),
  notes TEXT,
  image_data_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS image_captures_license_id_idx ON image_captures(license_id, created_at DESC);
CREATE INDEX IF NOT EXISTS image_captures_uploaded_by_idx ON image_captures(uploaded_by);

-- 8. App releases
CREATE TABLE IF NOT EXISTS app_releases (
  id TEXT PRIMARY KEY,
  version TEXT NOT NULL,
  release_channel TEXT NOT NULL DEFAULT 'stable' CHECK (release_channel IN ('stable', 'beta', 'canary')),
  download_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER CHECK (file_size IS NULL OR file_size > 0),
  sha256 TEXT NOT NULL DEFAULT '',
  release_notes TEXT NOT NULL DEFAULT '',
  is_latest INTEGER NOT NULL DEFAULT 0,
  is_mandatory INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 0,
  min_supported_version TEXT,
  published_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS app_releases_version_channel_uidx ON app_releases(version, release_channel);

-- 9. Quota logs
CREATE TABLE IF NOT EXISTS quota_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target_user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  actor_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  previous_limit INTEGER NOT NULL,
  new_limit INTEGER NOT NULL,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS quota_logs_target_user_idx ON quota_logs(target_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS quota_logs_actor_idx ON quota_logs(actor_id, created_at DESC);

-- 10. System audit logs
CREATE TABLE IF NOT EXISTS system_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  details TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS system_audit_logs_created_at_idx ON system_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS system_audit_logs_actor_id_idx ON system_audit_logs(actor_id, created_at DESC);

-- 11. System settings
CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  updated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO system_settings (key, value, description) VALUES
  ('license_format', '"HUMERA-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX"', 'Configurable display format template for generated license keys'),
  ('offline_grace_hours', '0', 'Configurable offline grace period in hours'),
  ('allow_seller_device_reset', 'false', 'Whether sellers can directly execute device resets without upline approval'),
  ('desktop_news', '{"date":"","items":[]}', 'Desktop news banner items returned to verified clients'),
  ('portal_support_links', '{"whatsapp_url":"","telegram_url":"","email":""}', 'Portal support links'),
  ('portal_installer_links', '{"windows_url":"","mac_url":"","notes":""}', 'Portal installer download links'),
  ('demo_generator_roles', '["owner","admin","master","super_seller","seller"]', 'Roles allowed to use demo success generator'),
  ('login_demo_config', '{"enabled":false,"duration_hours":2,"max_per_ip":1}', 'Public login demo key configuration');

-- 12. Role payment rates
CREATE TABLE IF NOT EXISTS role_payment_rates (
  target_role TEXT PRIMARY KEY CHECK (target_role IN ('admin', 'master', 'super_seller', 'seller')),
  rate_per_key REAL NOT NULL DEFAULT 0 CHECK (rate_per_key >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  billing_cycle TEXT NOT NULL DEFAULT 'per_key' CHECK (billing_cycle IN ('per_key', 'monthly', 'custom')),
  notes TEXT NOT NULL DEFAULT '',
  updated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO role_payment_rates (target_role, rate_per_key, currency, billing_cycle, notes) VALUES
  ('admin', 0, 'INR', 'per_key', ''),
  ('master', 0, 'INR', 'per_key', ''),
  ('super_seller', 0, 'INR', 'per_key', ''),
  ('seller', 0, 'INR', 'per_key', '');

-- 13. User payment rates
CREATE TABLE IF NOT EXISTS user_payment_rates (
  user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  rate_per_key REAL CHECK (rate_per_key IS NULL OR rate_per_key >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  billing_cycle TEXT NOT NULL DEFAULT 'per_key' CHECK (billing_cycle IN ('per_key', 'monthly', 'custom')),
  notes TEXT NOT NULL DEFAULT '',
  updated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 14. Portal notifications
CREATE TABLE IF NOT EXISTS portal_notifications (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type TEXT NOT NULL DEFAULT 'alert' CHECK (notification_type IN ('due_reminder', 'rate_update', 'alert', 'announcement')),
  target_role TEXT CHECK (target_role IS NULL OR target_role IN ('admin', 'master', 'super_seller', 'seller')),
  target_user_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
  due_amount REAL CHECK (due_amount IS NULL OR due_amount >= 0),
  due_date TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS portal_notifications_active_idx ON portal_notifications(is_active, created_at DESC);

-- 15. Payment settlements
CREATE TABLE IF NOT EXISTS payment_settlements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  recorded_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  amount_paid REAL NOT NULL CHECK (amount_paid > 0),
  rate_applied REAL NOT NULL CHECK (rate_applied >= 0),
  keys_credited INTEGER NOT NULL DEFAULT 0 CHECK (keys_credited >= 0),
  previous_due_amount REAL NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS payment_settlements_user_idx ON payment_settlements(user_id, created_at DESC);

-- 16. Login demo requests
CREATE TABLE IF NOT EXISTS login_demo_requests (
  id TEXT PRIMARY KEY,
  ip_address TEXT NOT NULL,
  license_id TEXT REFERENCES license_keys(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS login_demo_requests_ip_idx ON login_demo_requests(ip_address, created_at DESC);

-- 17. Demo success images
CREATE TABLE IF NOT EXISTS demo_success_images (
  id TEXT PRIMARY KEY,
  created_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  from_code TEXT NOT NULL,
  to_code TEXT NOT NULL,
  train_no TEXT NOT NULL,
  travel_class TEXT NOT NULL,
  quota TEXT NOT NULL,
  irctc_user_id TEXT NOT NULL,
  booked_time TEXT NOT NULL,
  pnr_masked TEXT NOT NULL,
  image_data_url TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS demo_success_images_creator_idx ON demo_success_images(created_by, created_at DESC);

-- 18. Verification attempts & security events
CREATE TABLE IF NOT EXISTS verification_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  license_id TEXT REFERENCES license_keys(id) ON DELETE SET NULL,
  key_prefix TEXT,
  request_id TEXT,
  hwid_hash TEXT,
  installation_id TEXT,
  ip_address TEXT,
  app_version TEXT,
  platform TEXT,
  outcome_code TEXT NOT NULL,
  ok INTEGER NOT NULL,
  client_timestamp TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS verification_attempts_license_idx ON verification_attempts(license_id, created_at DESC);

CREATE TABLE IF NOT EXISTS security_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warn', 'high', 'critical')),
  actor_id TEXT,
  license_id TEXT,
  request_id TEXT,
  ip_address TEXT,
  details TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS security_events_created_at_idx ON security_events(created_at DESC);
