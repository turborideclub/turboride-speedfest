-- Turboride Speedfest members area (module 3). Additive only: new sf_ tables and new
-- nullable columns on existing sf_ tables. Never touches the booking app's tables.
-- Safe to run more than once.

-- One-time login codes. Only a SHA-256 of email + code is stored.
CREATE TABLE IF NOT EXISTS sf_member_codes (
  id          BIGSERIAL PRIMARY KEY,
  email       TEXT NOT NULL,
  code_hash   TEXT NOT NULL,
  attempts    INT NOT NULL DEFAULT 0,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sf_member_codes_email_idx ON sf_member_codes (lower(email), created_at DESC);

-- Signed-in members. Only a SHA-256 of the cookie token is stored.
CREATE TABLE IF NOT EXISTS sf_member_sessions (
  token_hash  TEXT PRIMARY KEY,
  email       TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sf_member_sessions_email_idx ON sf_member_sessions (lower(email));

-- Cars added from the members area: the payment that adds them, and the seat hold while it is paid.
ALTER TABLE sf_entries ADD COLUMN IF NOT EXISTS payment_id      TEXT;
ALTER TABLE sf_entries ADD COLUMN IF NOT EXISTS hold_expires_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS sf_entries_payment_idx ON sf_entries (payment_id);

-- Payments: what a balance or add-cars payment covers, and its link (to resume an open payment).
ALTER TABLE sf_payments ADD COLUMN IF NOT EXISTS detail JSONB;

-- Drive sessions picked in the members area: one per car entry. A car takes one driver per session.
CREATE TABLE IF NOT EXISTS sf_drive_bookings (
  entry_id         BIGINT PRIMARY KEY REFERENCES sf_entries(id) ON DELETE CASCADE,
  registration_id  TEXT NOT NULL REFERENCES sf_registrations(id) ON DELETE CASCADE,
  city_slug        TEXT NOT NULL,
  car_slug         TEXT NOT NULL,
  event_date       DATE NOT NULL,
  slot_start       INT NOT NULL,   -- minutes from midnight
  slot_end         INT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (city_slug, car_slug, event_date, slot_start)
);
CREATE INDEX IF NOT EXISTS sf_drive_bookings_reg_idx ON sf_drive_bookings (registration_id);
