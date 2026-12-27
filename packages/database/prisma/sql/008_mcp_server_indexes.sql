-- ==============================================================================
-- Twiggy Genie — Phase 07 · Step 7.1 Remote MCP Server Read-Path Optimizations
-- Apply after `pnpm db:push` and SQL scripts 001..007.
-- Safe & idempotent. Compatible with Neon PG 16 & Local PG 16.
-- ==============================================================================

-- 1. Covering index for per-request MCP Bearer token DB user verification (index-only scan)
CREATE INDEX IF NOT EXISTS idx_users_mcp_bearer_lookup
  ON users (id)
  INCLUDE (email, is_eval_user);

-- 2. Covering index for per-request user safety profile hydration across all 8 MCP tools
CREATE INDEX IF NOT EXISTS idx_user_profiles_mcp_safety
  ON user_profiles (user_id)
  INCLUDE (diet, default_budget, city, lat, lng);

ANALYZE users;
ANALYZE user_profiles;
