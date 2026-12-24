-- Turboride Speedfest: the contact form now asks for an email and a subject instead of a
-- mobile number. Only touches sf_contact_messages. Safe to run more than once.
ALTER TABLE sf_contact_messages ADD COLUMN IF NOT EXISTS email   TEXT;
ALTER TABLE sf_contact_messages ADD COLUMN IF NOT EXISTS subject TEXT;
ALTER TABLE sf_contact_messages ALTER COLUMN mobile DROP NOT NULL;
