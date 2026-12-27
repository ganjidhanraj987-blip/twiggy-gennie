-- ==============================================================================
-- Twiggy Genie — Step 6.2 Dietary Protection Database Invariants & Indexes
-- Apply after `pnpm db:push` and `001_performance_indexes.sql`.
-- Safe & idempotent. Compatible with Neon PG 16 & Local PG 16.
-- ==============================================================================

-- 1. Guarantee Jain-certified dishes are ALWAYS veg (never egg or nonveg)
ALTER TABLE dishes
  DROP CONSTRAINT IF EXISTS chk_dishes_jain_requires_veg;

ALTER TABLE dishes
  ADD CONSTRAINT chk_dishes_jain_requires_veg
  CHECK (NOT jain_friendly OR veg_type = 'veg');

-- 2. Guarantee no dish classified as 'veg' silently carries an 'egg' allergen
ALTER TABLE dishes
  DROP CONSTRAINT IF EXISTS chk_dishes_veg_no_egg_allergen;

ALTER TABLE dishes
  ADD CONSTRAINT chk_dishes_veg_no_egg_allergen
  CHECK (veg_type <> 'veg' OR NOT ('egg' = ANY(allergens)));

-- 3. Partial composite index for strict Jain-certified dish queries (768 / 3,000 rows)
CREATE INDEX IF NOT EXISTS idx_dishes_jain_certified_available
  ON dishes (restaurant_id, price)
  WHERE available = TRUE AND veg_type = 'veg' AND jain_friendly = TRUE;

-- 4. Partial composite index for Eggetarian-eligible dish queries (2,225 / 3,000 rows)
CREATE INDEX IF NOT EXISTS idx_dishes_eggetarian_available
  ON dishes (restaurant_id, price)
  WHERE available = TRUE AND veg_type IN ('veg', 'egg');

ANALYZE dishes;
