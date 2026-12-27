-- ==============================================================================
-- Twiggy Genie — Phase 08 · Step 8.7 User-Approved Preference Memory Indexes
-- Apply after `pnpm db:push` and SQL scripts 001..009.
-- Safe & idempotent. Compatible with Neon PG 16 & Local PG 16.
-- ==============================================================================

-- 1. Partial index for confirmed user-approved preferences only
CREATE INDEX IF NOT EXISTS idx_user_preferences_confirmed_by_user
  ON user_preferences (user_id, category, updated_at DESC)
  WHERE confirmed_by_user = true;

-- 2. Partial index for confirmed (non-cancelled) order history aggregation
CREATE INDEX IF NOT EXISTS idx_orders_confirmed_history_by_user
  ON orders (user_id, placed_at DESC)
  WHERE status <> 'CANCELLED';

ANALYZE user_preferences;
ANALYZE orders;
