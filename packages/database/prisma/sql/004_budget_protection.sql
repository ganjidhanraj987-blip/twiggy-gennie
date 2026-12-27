-- ==============================================================================
-- Twiggy Genie — Step 6.4 Budget Protection Database Invariants & Indexes
-- Apply after `pnpm db:push` and SQL scripts 001..003.
-- Safe & idempotent. Compatible with Neon PG 16 & Local PG 16.
-- ==============================================================================

-- 1. Saved user default_budget bounded within valid INR limits (₹100 – ₹50,000)
ALTER TABLE user_profiles
  DROP CONSTRAINT IF EXISTS chk_user_profiles_default_budget_bounds;

ALTER TABLE user_profiles
  ADD CONSTRAINT chk_user_profiles_default_budget_bounds
  CHECK (default_budget >= 100 AND default_budget <= 50000);

-- 2. OrderConfirmation requires_high_value_confirm MUST stay synchronized with (total > 2000)
ALTER TABLE order_confirmations
  DROP CONSTRAINT IF EXISTS chk_confirmations_high_value_threshold_sync;

ALTER TABLE order_confirmations
  ADD CONSTRAINT chk_confirmations_high_value_threshold_sync
  CHECK (requires_high_value_confirm = (total > 2000));

-- 3. high_value_confirmed_at may only be populated when requires_high_value_confirm is TRUE
ALTER TABLE order_confirmations
  DROP CONSTRAINT IF EXISTS chk_confirmations_high_value_timestamp_valid;

ALTER TABLE order_confirmations
  ADD CONSTRAINT chk_confirmations_high_value_timestamp_valid
  CHECK (high_value_confirmed_at IS NULL OR requires_high_value_confirm = TRUE);

-- 4. Server-calculated total arithmetic integrity on confirmations and orders
ALTER TABLE order_confirmations
  DROP CONSTRAINT IF EXISTS chk_confirmations_total_arithmetic;

ALTER TABLE order_confirmations
  ADD CONSTRAINT chk_confirmations_total_arithmetic
  CHECK (total = subtotal + delivery_fee + tax_amount AND total >= 0);

ALTER TABLE orders
  DROP CONSTRAINT IF EXISTS chk_orders_total_arithmetic;

ALTER TABLE orders
  ADD CONSTRAINT chk_orders_total_arithmetic
  CHECK (total = subtotal + delivery_fee + tax_amount AND total >= 0);

-- 5. Partial index for monitoring active high-value confirmations awaiting renewed approval
CREATE INDEX IF NOT EXISTS idx_order_confirmations_high_value_pending
  ON order_confirmations (user_id, expires_at)
  WHERE requires_high_value_confirm = TRUE AND consumed_at IS NULL AND invalidated_at IS NULL;

ANALYZE user_profiles;
ANALYZE order_confirmations;
ANALYZE orders;
