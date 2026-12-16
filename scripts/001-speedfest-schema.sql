-- Turboride Speedfest: own tables in the shared database. All prefixed sf_ so they never
-- touch the booking app's tables. Safe to run more than once.

-- Key/value settings (prices, seats, switches). Missing keys fall back to code defaults.
CREATE TABLE IF NOT EXISTS sf_settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per city: open/paused switches and the cars paused in that city.
CREATE TABLE IF NOT EXISTS sf_cities (
  slug           TEXT PRIMARY KEY,
  prereg_open    BOOLEAN NOT NULL DEFAULT true,
  second_open    BOOLEAN NOT NULL DEFAULT true,
  paused_cars    TEXT[]  NOT NULL DEFAULT '{}',
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A pre-registration: one buyer, one city, 1 to 5 cars.
CREATE TABLE IF NOT EXISTS sf_registrations (
  id                TEXT PRIMARY KEY,               -- SF-XXXXXX
  city_slug         TEXT NOT NULL,
  buyer_name        TEXT NOT NULL,
  buyer_email       TEXT NOT NULL,
  buyer_phone       TEXT NOT NULL,
  is_gift           BOOLEAN NOT NULL DEFAULT false,
  recipient_name    TEXT,
  recipient_email   TEXT,
  recipient_phone   TEXT,
  notify_recipient  BOOLEAN NOT NULL DEFAULT false,
  car_count         INT NOT NULL,
  price_per_car     INT NOT NULL,                   -- list price incl. GST (rupees)
  discount_per_car  INT NOT NULL,
  prereg_per_car    INT NOT NULL,
  total_amount      INT NOT NULL,                   -- after discount, incl. GST
  prereg_amount     INT NOT NULL,                   -- due today
  balance_amount    INT NOT NULL,                   -- due when the city fills
  status            TEXT NOT NULL DEFAULT 'pending', -- pending | paid | failed | cancelled | refunded
  hold_expires_at   TIMESTAMPTZ NOT NULL,
  paid_at           TIMESTAMPTZ,
  confirmation_sent_at TIMESTAMPTZ,
  source            JSONB,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sf_registrations_city_idx   ON sf_registrations (city_slug, status);
CREATE INDEX IF NOT EXISTS sf_registrations_email_idx  ON sf_registrations (lower(buyer_email));

-- One row per car in a registration. Counts toward seats while paid, or while the hold is live.
CREATE TABLE IF NOT EXISTS sf_entries (
  id               BIGSERIAL PRIMARY KEY,
  registration_id  TEXT NOT NULL REFERENCES sf_registrations(id) ON DELETE CASCADE,
  city_slug        TEXT NOT NULL,
  car_slug         TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'held',    -- held | prereg_paid | confirmed | cancelled
  game_code        TEXT UNIQUE,                     -- SF-BLR-XXXX, issued once paid
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (registration_id, car_slug)
);
CREATE INDEX IF NOT EXISTS sf_entries_city_car_idx ON sf_entries (city_slug, car_slug, status);

-- Every gateway payment (pre-registration today; balance and franchise later).
CREATE TABLE IF NOT EXISTS sf_payments (
  id               TEXT PRIMARY KEY,                -- the reference sent to the gateway
  registration_id  TEXT REFERENCES sf_registrations(id) ON DELETE SET NULL,
  kind             TEXT NOT NULL,                   -- prereg | balance | franchise
  amount           INT NOT NULL,                    -- rupees
  gateway          TEXT NOT NULL DEFAULT 'razorpay',
  gateway_order_id TEXT,                            -- Razorpay payment link id
  gateway_payment_id TEXT,
  status           TEXT NOT NULL DEFAULT 'created', -- created | paid | failed
  amount_paid      INT,
  paid_at          TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sf_payments_status_idx ON sf_payments (status, created_at);
CREATE INDEX IF NOT EXISTS sf_payments_reg_idx    ON sf_payments (registration_id);

-- Messages from the contact form.
CREATE TABLE IF NOT EXISTS sf_contact_messages (
  id         BIGSERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  mobile     TEXT NOT NULL,
  message    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
