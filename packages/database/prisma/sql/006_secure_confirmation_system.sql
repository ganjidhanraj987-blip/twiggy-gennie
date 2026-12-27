-- ==============================================================================
-- Twiggy Genie — Step 6.6 Secure Confirmation System Database Invariants
-- Apply after `pnpm db:push` and SQL scripts 001..005.
-- Safe & idempotent. Compatible with Neon PG 16 & Local PG 16.
-- ==============================================================================

-- 1. Guarantee cart_hash is always a valid 64-character lowercase SHA-256 hex digest
ALTER TABLE order_confirmations
  DROP CONSTRAINT IF EXISTS chk_confirmations_cart_hash_sha256;

ALTER TABLE order_confirmations
  ADD CONSTRAINT chk_confirmations_cart_hash_sha256
  CHECK (cart_hash ~ '^[0-9a-f]{64}$');

-- 2. Guarantee mutual exclusion: a confirmation can never be both consumed AND invalidated
ALTER TABLE order_confirmations
  DROP CONSTRAINT IF EXISTS chk_confirmations_single_terminal_state;

ALTER TABLE order_confirmations
  ADD CONSTRAINT chk_confirmations_single_terminal_state
  CHECK (NOT (consumed_at IS NOT NULL AND invalidated_at IS NOT NULL));

-- 3. Guarantee TTL expiry is strictly after creation timestamp
ALTER TABLE order_confirmations
  DROP CONSTRAINT IF EXISTS chk_confirmations_expiry_after_created;

ALTER TABLE order_confirmations
  ADD CONSTRAINT chk_confirmations_expiry_after_created
  CHECK (expires_at > created_at);

-- 4. Guarantee no confirmation can be recorded as consumed after its expiration timestamp
ALTER TABLE order_confirmations
  DROP CONSTRAINT IF EXISTS chk_confirmations_consumed_before_expiry;

ALTER TABLE order_confirmations
  ADD CONSTRAINT chk_confirmations_consumed_before_expiry
  CHECK (consumed_at IS NULL OR consumed_at <= expires_at);

-- 5. Partial index for O(1) lookup of active unconsumed, non-invalidated confirmations per user
CREATE INDEX IF NOT EXISTS idx_order_confirmations_active_user
  ON order_confirmations (user_id, created_at DESC)
  WHERE consumed_at IS NULL AND invalidated_at IS NULL;

ANALYZE order_confirmations;
