-- ==============================================================================
-- Twiggy Genie — Step 6.7 Order Lifecycle Simulator Database Invariants
-- Apply after `pnpm db:push` and SQL scripts 001..006.
-- Safe & idempotent. Compatible with Neon PG 16 & Local PG 16.
-- ==============================================================================

-- 1. Guarantee idempotent persistent event history (at most one event per stage per order)
CREATE UNIQUE INDEX IF NOT EXISTS uq_order_status_events_order_status
  ON order_status_events (order_id, status);

-- 2. Restrict order_status_events.source to audited system sources
ALTER TABLE order_status_events
  DROP CONSTRAINT IF EXISTS chk_order_status_events_valid_source;

ALTER TABLE order_status_events
  ADD CONSTRAINT chk_order_status_events_valid_source
  CHECK (source IN ('checkout', 'simulator', 'restaurant', 'user', 'system', 'admin'));

-- 3. Guarantee orders.cancelled_at stays strictly synchronized with status = 'CANCELLED'
ALTER TABLE orders
  DROP CONSTRAINT IF EXISTS chk_orders_cancelled_timestamp_sync;

ALTER TABLE orders
  ADD CONSTRAINT chk_orders_cancelled_timestamp_sync
  CHECK ((status = 'CANCELLED') = (cancelled_at IS NOT NULL));

-- 4. Partial index for O(1) active order catch-up sweeps per user
CREATE INDEX IF NOT EXISTS idx_orders_active_lifecycle
  ON orders (user_id, placed_at DESC)
  WHERE status IN ('PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY');

ANALYZE orders;
ANALYZE order_status_events;
