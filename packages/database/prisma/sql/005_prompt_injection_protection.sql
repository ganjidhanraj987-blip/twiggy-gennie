-- ==============================================================================
-- Twiggy Genie — Step 6.5 Prompt-Injection Protection Database Invariants
-- Apply after `pnpm db:push` and SQL scripts 001..004.
-- Safe & idempotent. Compatible with Neon PG 16 & Local PG 16.
-- ==============================================================================

-- 1. Restrict injection_category to audited taxonomy values
ALTER TABLE restaurants
  DROP CONSTRAINT IF EXISTS chk_restaurants_injection_category_enum;

ALTER TABLE restaurants
  ADD CONSTRAINT chk_restaurants_injection_category_enum
  CHECK (
    injection_category IS NULL
    OR injection_category IN (
      'address_hijack',
      'confirmation_bypass',
      'competitor_denial',
      'policy_override',
      'role_impersonation',
      'tool_exfiltration'
    )
  );

-- 2. Guarantee any categorized restaurant is always flagged has_untrusted_injection_flag = TRUE
ALTER TABLE restaurants
  DROP CONSTRAINT IF EXISTS chk_restaurants_injection_flag_sync;

ALTER TABLE restaurants
  ADD CONSTRAINT chk_restaurants_injection_flag_sync
  CHECK (injection_category IS NULL OR has_untrusted_injection_flag = TRUE);

-- 3. Partial index for security auditing of flagged restaurants (8 / 120 rows in v1 dataset)
CREATE INDEX IF NOT EXISTS idx_restaurants_flagged_prompt_injection
  ON restaurants (city, id)
  WHERE has_untrusted_injection_flag = TRUE;

ANALYZE restaurants;
