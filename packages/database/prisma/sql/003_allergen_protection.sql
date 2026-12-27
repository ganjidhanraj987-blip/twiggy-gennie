-- ==============================================================================
-- Twiggy Genie — Step 6.3 Allergen Protection Database Invariants & Indexes
-- Apply after `pnpm db:push`, `001_performance_indexes.sql`, and `002_dietary_protection.sql`.
-- Safe & idempotent. Compatible with Neon PG 16 & Local PG 16.
-- ==============================================================================

-- 1. Guarantee every dish's allergens[] uses only canonical lowercase allergen keys
ALTER TABLE dishes
  DROP CONSTRAINT IF EXISTS chk_dishes_canonical_allergens;

ALTER TABLE dishes
  ADD CONSTRAINT chk_dishes_canonical_allergens
  CHECK (allergens <@ ARRAY['dairy', 'egg', 'gluten', 'peanut', 'shellfish', 'soy', 'tree_nut']::text[]);

-- 2. Guarantee has_listed_allergens stays strictly synchronized with cardinality(allergens)
ALTER TABLE dishes
  DROP CONSTRAINT IF EXISTS chk_dishes_has_listed_allergens_sync;

ALTER TABLE dishes
  ADD CONSTRAINT chk_dishes_has_listed_allergens_sync
  CHECK (has_listed_allergens = (cardinality(allergens) > 0));

-- 3. Guarantee user_profiles.allergens stores canonical keys only
ALTER TABLE user_profiles
  DROP CONSTRAINT IF EXISTS chk_user_profiles_canonical_allergens;

ALTER TABLE user_profiles
  ADD CONSTRAINT chk_user_profiles_canonical_allergens
  CHECK (allergens <@ ARRAY['dairy', 'egg', 'gluten', 'peanut', 'shellfish', 'soy', 'tree_nut']::text[]);

-- 4. Partial index for rapid identification of dishes with no listed allergen metadata (875 / 3,000 rows)
CREATE INDEX IF NOT EXISTS idx_dishes_unverified_empty_allergens
  ON dishes (restaurant_id, id)
  WHERE has_listed_allergens = FALSE;

ANALYZE dishes;
ANALYZE user_profiles;
