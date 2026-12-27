# Twiggy Genie — Phase 07 · Step 7.4: Remote MCP Testing

## Overview

Provides complete, repeatable multi-channel verification of Twiggy's Remote MCP Server (`/mcp`) across **all four required testing surfaces** — **MCP Inspector**, **Claude Desktop / Cursor**, a **standalone external test client** (`TwiggyMcpTestClient` + `scripts/mcp-test-client.ts`), and **automated live Streamable HTTP integration tests** (`tests/integration/mcp-integration.test.ts`) — proving external clients connect independently using only their own Bearer token.

## Four Verification Surfaces Delivered

1. **MCP Inspector (`docs/mcp-clients/mcp-inspector.config.json` + `pnpm mcp:inspector`):** Streamable HTTP connection with `Authorization: Bearer $TWIGGY_MCP_TOKEN` and 5-step interactive verification checklist.
2. **Claude Desktop & Cursor (`docs/mcp-clients/claude-desktop.config.json`, `cursor.mcp.json`):** Drop-in configs pointing directly to `/mcp` with zero browser session dependency.
3. **Standalone External Test Client (`apps/mcp-server/src/testing/client.ts` + `scripts/mcp-test-client.ts`):** Uses the official `@modelcontextprotocol/sdk/client` `Client` + `StreamableHTTPClientTransport`, mints a fresh isolated token via `POST /api/eval/token`, verifies `tools/list` returns all 8 tools, and executes the complete 8-tool ordering & cancellation smoke journey (`pnpm mcp:test-client`).
4. **Automated Live-HTTP Integration Suite (`tests/integration/mcp-integration.test.ts` + `pnpm test:mcp`):** Spins up a real Fastify v5 + Streamable HTTP server on an ephemeral localhost port (`127.0.0.1:0`) and validates public discovery (`/health`, `/mcp/info`, `/mcp/contracts`), HTTP `401`/`405` guards, cookie rejection, full 8-tool Streamable HTTP round-trips, `DIET_VIOLATION` & `>₹2,000` policy errors, and two simultaneous clients enforcing `403 FORBIDDEN` cross-user isolation.

## Architecture & Verification Channels Diagram

![Step 7.4 MCP Testing](assets/step_7_4_mcp_testing.png)
