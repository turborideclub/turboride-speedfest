-- Turboride Speedfest admin (module 2). Additive only: new sf_ tables and new nullable or
-- defaulted columns on existing sf_ tables. Never touches the booking app's tables.
-- Safe to run more than once.

-- The one admin account. Passwords are scrypt hashes (salt:hash, hex).
CREATE TABLE IF NOT EXISTS sf_admins (
  id                 SERIAL PRIMARY KEY,
  email              TEXT NOT NULL UNIQUE,
  name               TEXT NOT NULL DEFAULT 'Turboride Admin',
  mobile             TEXT,
  password_hash      TEXT NOT NULL,
  notify_on_booking  BOOLEAN NOT NULL DEFAULT true,
  daily_summary      BOOLEAN NOT NULL DEFAULT true,
  failed_logins      INT NOT NULL DEFAULT 0,
  locked_until       TIMESTAMPTZ,
  reset_token_hash   TEXT,
  reset_expires_at   TIMESTAMPTZ,
  last_login_at      TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Signed-in sessions. Only a SHA-256 of the cookie token is stored.
CREATE TABLE IF NOT EXISTS sf_admin_sessions (
  token_hash  TEXT PRIMARY KEY,
  admin_id    INT NOT NULL REFERENCES sf_admins(id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sf_admin_sessions_admin_idx ON sf_admin_sessions (admin_id);

-- What the admin changed: manual bookings, moves, refunds, resends, settings.
CREATE TABLE IF NOT EXISTS sf_admin_log (
  id               BIGSERIAL PRIMARY KEY,
  admin_email      TEXT NOT NULL,
  action           TEXT NOT NULL,
  registration_id  TEXT,
  detail           JSONB,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sf_admin_log_created_idx ON sf_admin_log (created_at DESC);

-- Registrations: second payment, refunds, moves and manual bookings.
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS balance_paid_at TIMESTAMPTZ;
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS refunded_at     TIMESTAMPTZ;
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS refund_amount   INT;
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS moved_from      TEXT;
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS added_by_admin  BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS sf_registrations_paid_idx ON sf_registrations (paid_at);

-- Entries: cars added after sign-up (members area, module 3).
ALTER TABLE sf_entries ADD COLUMN IF NOT EXISTS added_later BOOLEAN NOT NULL DEFAULT false;

-- Cities: event dates and the drive location.
ALTER TABLE sf_cities ADD COLUMN IF NOT EXISTS event_dates   DATE[] NOT NULL DEFAULT '{}';
ALTER TABLE sf_cities ADD COLUMN IF NOT EXISTS location_url  TEXT;
ALTER TABLE sf_cities ADD COLUMN IF NOT EXISTS show_location BOOLEAN NOT NULL DEFAULT false;

-- Contact messages: read or not.
ALTER TABLE sf_contact_messages ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;
