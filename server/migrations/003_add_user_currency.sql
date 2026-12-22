-- ============================================================
-- 003: Add preferred currency column to users table
-- ============================================================

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'USD';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_currency_format'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT chk_users_currency_format
      CHECK (currency ~ '^[A-Z]{3}$');
  END IF;
END $$;
