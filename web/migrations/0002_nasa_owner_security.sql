-- 0002_nasa_owner_security.sql
-- Adds first-login password change enforcement, login rate limiting, and NASA license format default.

ALTER TABLE profiles ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS login_rate_limits (
  ip_key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_start TEXT NOT NULL,
  blocked_until TEXT
);

UPDATE system_settings
SET value = '"NASA-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX"',
    updated_at = datetime('now')
WHERE key = 'license_format';
