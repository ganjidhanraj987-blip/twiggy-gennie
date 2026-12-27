-- ==============================================================================
-- Twiggy Genie — Step 3.4 PostgreSQL Performance & Search Optimization DDL
-- Apply after `pnpm db:push` via: `pnpm db:indexes`
-- Safe & idempotent (`IF NOT EXISTS`). Compatible with Neon PG 16 & Local PG 16.
-- ==============================================================================

-- 1. Enable trigram extension for fast case-insensitive substring search (ILIKE '%...%')
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. Trigram GIN indexes accelerating restaurant name, cuisine & dish name search
CREATE INDEX IF NOT EXISTS idx_restaurants_name_trgm
  ON restaurants USING GIN (name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_restaurants_cuisine_trgm
  ON restaurants USING GIN (cuisine gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_dishes_name_trgm
  ON dishes USING GIN (name gin_trgm_ops);

-- 3. GIN index on text[] allergens for fast allergen-exclusion checks (NOT (allergens && ARRAY[...]))
CREATE INDEX IF NOT EXISTS idx_dishes_allergens_gin
  ON dishes USING GIN (allergens);

-- 4. Partial composite index for hot discovery path: open restaurants by city, cuisine & rating
CREATE INDEX IF NOT EXISTS idx_restaurants_open_city_cuisine_rating
  ON restaurants (city, cuisine, rating DESC)
  WHERE is_open = true;

-- 5. Partial composite index for active available dishes filtered by restaurant, diet & price
CREATE INDEX IF NOT EXISTS idx_dishes_available_diet_price
  ON dishes (restaurant_id, veg_type, jain_friendly, price, spice_level)
  WHERE available = true;

-- 6. Partial index for active, unconsumed, non-invalidated checkout confirmations
CREATE INDEX IF NOT EXISTS idx_order_confirmations_active
  ON order_confirmations (user_id, expires_at)
  WHERE consumed_at IS NULL AND invalidated_at IS NULL;

-- 7. Partial index for live/in-flight orders tracked via SSE & track_order
CREATE INDEX IF NOT EXISTS idx_orders_active_user
  ON orders (user_id, placed_at DESC)
  WHERE status NOT IN ('DELIVERED', 'CANCELLED');

-- 8. Refresh planner statistics after seeding 120 restaurants + 3,000 dishes
ANALYZE restaurants;
ANALYZE dishes;
ANALYZE restaurant_hours;
ANALYZE restaurant_status;
