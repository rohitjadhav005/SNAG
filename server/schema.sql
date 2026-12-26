CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  age INTEGER CHECK (age IS NULL OR (age BETWEEN 13 AND 120)),
  profile_completed BOOLEAN NOT NULL DEFAULT FALSE,
  notifications_enabled BOOLEAN,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS age INTEGER CHECK (age IS NULL OR (age BETWEEN 13 AND 120));
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_completed BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS notifications_enabled BOOLEAN;

CREATE TABLE IF NOT EXISTS otp_codes (
  id BIGSERIAL PRIMARY KEY,
  email TEXT,
  phone TEXT,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE otp_codes ALTER COLUMN email DROP NOT NULL;
ALTER TABLE otp_codes ADD COLUMN IF NOT EXISTS phone TEXT;

CREATE TABLE IF NOT EXISTS snags (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task TEXT NOT NULL CHECK (char_length(task) BETWEEN 1 AND 120),
  blocker TEXT NOT NULL CHECK (char_length(blocker) BETWEEN 1 AND 180),
  minutes INTEGER NOT NULL CHECK (minutes BETWEEN 1 AND 1440),
  category TEXT NOT NULL DEFAULT 'Other',
  project TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS otp_codes_email_idx ON otp_codes(email, created_at DESC);
CREATE INDEX IF NOT EXISTS otp_codes_phone_idx ON otp_codes(phone, created_at DESC);
CREATE INDEX IF NOT EXISTS snags_user_created_idx ON snags(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS users_created_idx ON users(created_at DESC);
