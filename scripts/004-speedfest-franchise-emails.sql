-- Turboride Speedfest module 4: franchise applications and email automation.
-- Additive only: new sf_ tables and new nullable columns on existing sf_ tables.
-- Never touches the booking app's tables. Safe to run more than once.

-- Franchise applications from the members area. The row is made when the applicant starts
-- the EOI payment (status unpaid); it becomes pending once the fee is paid.
CREATE TABLE IF NOT EXISTS sf_franchise_applications (
  id            TEXT PRIMARY KEY,                 -- FR-XXXXXX
  member_email  TEXT NOT NULL,                    -- the members-area login that applied
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  phone         TEXT NOT NULL,
  city_slug     TEXT NOT NULL,
  area          TEXT NOT NULL,
  background    TEXT NOT NULL,
  funding       TEXT NOT NULL,                    -- own-funds | loan-or-partner | not-yet
  timeline      TEXT NOT NULL,                    -- now | one-month | three-months | later
  site          TEXT NOT NULL,                    -- yes | no
  site_tenure   TEXT,                             -- owned | leased | rented
  will_help     BOOLEAN NOT NULL DEFAULT false,
  eoi_amount    INT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'unpaid',   -- unpaid | pending | approved | rejected | failed
  paid_at       TIMESTAMPTZ,
  decided_at    TIMESTAMPTZ,
  decided_by    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sf_franchise_member_idx ON sf_franchise_applications (lower(member_email), status);
CREATE INDEX IF NOT EXISTS sf_franchise_status_idx ON sf_franchise_applications (status, paid_at);

-- The EOI payment points at its application.
ALTER TABLE sf_payments ADD COLUMN IF NOT EXISTS franchise_id TEXT;
CREATE INDEX IF NOT EXISTS sf_payments_franchise_idx ON sf_payments (franchise_id);

-- Edited copy of the automated emails. No row, or a NULL subject/body, means the default copy.
CREATE TABLE IF NOT EXISTS sf_email_templates (
  id          TEXT PRIMARY KEY,
  enabled     BOOLEAN NOT NULL DEFAULT true,
  subject     TEXT,
  body        TEXT,
  delay_days  INT,
  updated_by  TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One-off bulk emails sent from the admin.
CREATE TABLE IF NOT EXISTS sf_bulk_emails (
  id           BIGSERIAL PRIMARY KEY,
  subject      TEXT NOT NULL,
  body         TEXT NOT NULL,
  audience     TEXT NOT NULL,                     -- all | unpaid | paid
  cities       TEXT[] NOT NULL DEFAULT '{}',
  recipients   INT NOT NULL DEFAULT 0,
  admin_email  TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Emails that go to many drivers at once (city full, venue and date, reminders, bulk).
-- dedupe_key makes sure no one gets the same email twice.
CREATE TABLE IF NOT EXISTS sf_email_outbox (
  id               BIGSERIAL PRIMARY KEY,
  dedupe_key       TEXT NOT NULL UNIQUE,
  template_id      TEXT,
  bulk_id          BIGINT,
  registration_id  TEXT,
  to_email         TEXT NOT NULL,
  subject          TEXT NOT NULL,
  body             TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'pending', -- pending | sending | sent | failed
  attempts         INT NOT NULL DEFAULT 0,
  last_error       TEXT,
  locked_until     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at          TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS sf_email_outbox_status_idx ON sf_email_outbox (status, id);
CREATE INDEX IF NOT EXISTS sf_email_outbox_bulk_idx ON sf_email_outbox (bulk_id);

-- Cities: when all entries filled, the venue name, and when the venue and date were announced.
ALTER TABLE sf_cities ADD COLUMN IF NOT EXISTS filled_at    TIMESTAMPTZ;
ALTER TABLE sf_cities ADD COLUMN IF NOT EXISTS venue        TEXT;
ALTER TABLE sf_cities ADD COLUMN IF NOT EXISTS announced_at TIMESTAMPTZ;
