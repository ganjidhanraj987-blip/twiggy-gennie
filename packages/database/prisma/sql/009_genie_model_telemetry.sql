-- ==============================================================================
-- Twiggy Genie — Phase 08 · Step 8.1 Genie Model Telemetry & Conversation Indexes
-- Apply after `pnpm db:push` and SQL scripts 001..008.
-- Safe & idempotent. Compatible with Neon PG 16 & Local PG 16.
-- ==============================================================================

-- 1. Partial index for rapid token usage & cost aggregation across assistant messages
CREATE INDEX IF NOT EXISTS idx_messages_token_usage_present
  ON messages (conversation_id, created_at DESC)
  WHERE token_usage IS NOT NULL;

-- 2. Partial index for tool-call audit & observability lookups
CREATE INDEX IF NOT EXISTS idx_messages_tool_calls_present
  ON messages (conversation_id, created_at DESC)
  WHERE tool_calls IS NOT NULL;

ANALYZE conversations;
ANALYZE messages;
