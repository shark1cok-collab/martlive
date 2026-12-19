-- ============================================================
-- Kess Market Live - Initial PostgreSQL / Supabase Migration
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------
-- Helper trigger to auto-maintain updated_at timestamps
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------
-- 1. USERS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                  VARCHAR(120) NOT NULL,
  email                 VARCHAR(255) NOT NULL UNIQUE,
  phone                 VARCHAR(40),
  address               TEXT,
  username              VARCHAR(60)  NOT NULL UNIQUE,
  password_hash         TEXT         NOT NULL,
  role                  VARCHAR(20)  NOT NULL DEFAULT 'user'
                        CHECK (role IN ('super_admin', 'admin', 'user')),
  is_suspended          BOOLEAN      NOT NULL DEFAULT FALSE,
  suspension_reason     TEXT,
  must_change_password  BOOLEAN      NOT NULL DEFAULT FALSE,
  failed_login_attempts INTEGER      NOT NULL DEFAULT 0 CHECK (failed_login_attempts >= 0),
  locked_until          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_suspension_reason
    CHECK (is_suspended = FALSE OR (suspension_reason IS NOT NULL AND length(trim(suspension_reason)) > 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower    ON users (LOWER(email));
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower ON users (LOWER(username));
CREATE INDEX IF NOT EXISTS idx_users_role                  ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_is_suspended          ON users (is_suspended);
CREATE INDEX IF NOT EXISTS idx_users_created_at            ON users (created_at DESC);

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- 2. PACKAGES
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS packages (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(80)   NOT NULL UNIQUE,
  description   TEXT,
  min_amount    NUMERIC(14,2) NOT NULL CHECK (min_amount > 0),
  max_amount    NUMERIC(14,2) NOT NULL CHECK (max_amount >= min_amount),
  roi_percent   NUMERIC(6,2)  NOT NULL CHECK (roi_percent > 0 AND roi_percent <= 1000),
  duration_days INTEGER       NOT NULL CHECK (duration_days > 0),
  is_active     BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_packages_is_active  ON packages (is_active);
CREATE INDEX IF NOT EXISTS idx_packages_min_amount ON packages (min_amount);

DROP TRIGGER IF EXISTS trg_packages_updated_at ON packages;
CREATE TRIGGER trg_packages_updated_at
  BEFORE UPDATE ON packages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- 3. INVESTMENTS (days_left is computed dynamically via view/query)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS investments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  package_id       UUID          REFERENCES packages(id) ON DELETE SET NULL,
  package_name     VARCHAR(80)   NOT NULL,
  initial_deposit  NUMERIC(14,2) NOT NULL CHECK (initial_deposit > 0),
  roi_percent      NUMERIC(6,2)  NOT NULL CHECK (roi_percent > 0),
  expected_return  NUMERIC(14,2) NOT NULL CHECK (expected_return >= initial_deposit),
  start_date       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  end_date         TIMESTAMPTZ   NOT NULL,
  status           VARCHAR(20)   NOT NULL DEFAULT 'active'
                   CHECK (status IN ('pending', 'active', 'completed', 'cancelled')),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_investment_dates CHECK (end_date > start_date)
);

CREATE INDEX IF NOT EXISTS idx_investments_user_id    ON investments (user_id);
CREATE INDEX IF NOT EXISTS idx_investments_package_id ON investments (package_id);
CREATE INDEX IF NOT EXISTS idx_investments_status     ON investments (status);
CREATE INDEX IF NOT EXISTS idx_investments_end_date   ON investments (end_date);
CREATE INDEX IF NOT EXISTS idx_investments_created_at ON investments (created_at DESC);

DROP TRIGGER IF EXISTS trg_investments_updated_at ON investments;
CREATE TRIGGER trg_investments_updated_at
  BEFORE UPDATE ON investments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE VIEW investments_with_days_left AS
SELECT
  i.*,
  GREATEST(
    0,
    CEIL(EXTRACT(EPOCH FROM (i.end_date - NOW())) / 86400.0)::INTEGER
  ) AS days_left,
  (NOW() >= i.end_date AND i.status IN ('active', 'completed')) AS is_matured
FROM investments i;

-- ------------------------------------------------------------
-- 4. WITHDRAWAL REQUESTS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  investment_id   UUID          REFERENCES investments(id) ON DELETE SET NULL,
  amount          NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  bank_name       VARCHAR(120)  NOT NULL,
  account_name    VARCHAR(120)  NOT NULL,
  account_number  VARCHAR(60)   NOT NULL,
  status          VARCHAR(20)   NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'approved', 'rejected', 'paid')),
  admin_note      TEXT,
  processed_by    UUID          REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  processed_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_withdrawals_user_id       ON withdrawal_requests (user_id);
CREATE INDEX IF NOT EXISTS idx_withdrawals_investment_id ON withdrawal_requests (investment_id);
CREATE INDEX IF NOT EXISTS idx_withdrawals_status        ON withdrawal_requests (status);
CREATE INDEX IF NOT EXISTS idx_withdrawals_created_at    ON withdrawal_requests (created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_withdrawals_active_investment
  ON withdrawal_requests (investment_id)
  WHERE investment_id IS NOT NULL AND status IN ('pending', 'approved', 'paid');

-- ------------------------------------------------------------
-- 5. SUPPORT TICKETS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS support_tickets (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject     VARCHAR(180) NOT NULL,
  message     TEXT         NOT NULL,
  status      VARCHAR(20)  NOT NULL DEFAULT 'open'
              CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tickets_user_id    ON support_tickets (user_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status     ON support_tickets (status);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON support_tickets (created_at DESC);

DROP TRIGGER IF EXISTS trg_tickets_updated_at ON support_tickets;
CREATE TRIGGER trg_tickets_updated_at
  BEFORE UPDATE ON support_tickets
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- 6. TICKET REPLIES
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ticket_replies (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id   UUID        NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_id   UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message     TEXT        NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ticket_replies_ticket_id  ON ticket_replies (ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_replies_sender_id  ON ticket_replies (sender_id);
CREATE INDEX IF NOT EXISTS idx_ticket_replies_created_at ON ticket_replies (created_at ASC);

-- ------------------------------------------------------------
-- 7. CONTACT MESSAGES
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contact_messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(120) NOT NULL,
  email       VARCHAR(255) NOT NULL,
  message     TEXT         NOT NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at ON contact_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_messages_email      ON contact_messages (LOWER(email));

-- ------------------------------------------------------------
-- 8. AUDIT LOGS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    UUID         REFERENCES users(id) ON DELETE SET NULL,
  action      VARCHAR(100) NOT NULL,
  table_name  VARCHAR(60)  NOT NULL,
  record_id   TEXT,
  details     JSONB,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id   ON audit_logs (actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_table_name ON audit_logs (table_name);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action     ON audit_logs (action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);
