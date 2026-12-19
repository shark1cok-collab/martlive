-- ============================================================
-- Kess Market Live - Idempotent Investment Package Seed
-- ============================================================

INSERT INTO packages (name, description, min_amount, max_amount, roi_percent, duration_days, is_active)
VALUES
  (
    'Starter',
    'Entry-level portfolio designed for first-time investors exploring structured market cycles.',
    100.00,
    999.99,
    8.50,
    30,
    TRUE
  ),
  (
    'Silver',
    'Balanced growth tier offering enhanced target yields over a mid-term maturity cycle.',
    1000.00,
    4999.99,
    14.00,
    45,
    TRUE
  ),
  (
    'Gold',
    'High-yield allocation tailored for active investors seeking compounded cycle returns.',
    5000.00,
    19999.99,
    22.00,
    60,
    TRUE
  ),
  (
    'Platinum',
    'Premier institutional-grade tier featuring priority payout review and top target ROI.',
    20000.00,
    250000.00,
    32.00,
    90,
    TRUE
  )
ON CONFLICT (name) DO NOTHING;
