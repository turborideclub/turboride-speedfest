-- Turboride Speedfest: three payments (today, when the city fills, on event day), the all-5-cars
-- combo packages and the timed bonuses. Only adds columns and one table. Safe to run more than once.
--
-- balance_amount stays the second payment (due when the city fills); event_day_amount is what is
-- left for event day. Bookings made before this keep 0 there: their second payment was the full balance.
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS laps_per_car      INT NOT NULL DEFAULT 5;
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS second_percent    INT NOT NULL DEFAULT 0;   -- % of the total due when the city fills (0 = the full balance)
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS event_day_amount  INT NOT NULL DEFAULT 0;
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS event_day_paid_at TIMESTAMPTZ;
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS combo_percent     INT NOT NULL DEFAULT 0;   -- Supercar Combo Discount, when the coupon was applied
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS combo_discount    INT NOT NULL DEFAULT 0;   -- the same in rupees, for the whole booking
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS game_code_count   INT;                      -- NULL = 1 per car
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS has_bonuses       BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS reel_ids          TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE sf_registrations ADD COLUMN IF NOT EXISTS passenger_cars    TEXT[] NOT NULL DEFAULT '{}';

-- When each 20-minute bonus offer started, so the time limit is checked on the server.
CREATE TABLE IF NOT EXISTS sf_bonus_offers (
  token       TEXT PRIMARY KEY,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
