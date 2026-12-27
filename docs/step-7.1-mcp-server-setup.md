# Twiggy Genie — Phase 07 · Step 7.1: Remote MCP Server Setup

## Overview

Production-hardens `apps/mcp-server` (`@twiggy/mcp-server`) on the official `@modelcontextprotocol/sdk` Streamable HTTP transport so external assistants (Claude Desktop, Cursor, ChatGPT, Gemini, MCP Inspector, and the evaluation harness) can connect directly to `/mcp` using standalone Bearer JWT authentication.

## Engineering Deliverables Implemented

1. **Runtime Configuration & Discovery (`apps/mcp-server/src/config.ts`):** `resolveMcpServerConfig()` + `buildMcpServerInfo()` exposed via public `GET /mcp/info`.
2. **Bearer Authentication & Per-User Authorization (`apps/mcp-server/src/auth.ts`):** HS256 JWT + live PostgreSQL user lookup, browser session cookie rejection, `McpExecutionContext` correlation tracking, and `assertMcpUserAuthorized()` guard.
3. **Structured Outputs & Transport Error Handling (`apps/mcp-server/src/errors.ts`):** Emits both MCP `content` JSON text and `structuredContent` envelopes (`ok`, `tool`, `data`/`error`, `_security`, `meta`), RFC 6750 `401 WWW-Authenticate`, `405 Allow` with JSON-RPC `-32005`, and safe post-hijack `-32603` responder.
4. **Hardened Streamable HTTP Route & Standalone Host (`registerMcpRoute.ts` + `server.ts`):** `reply.hijack()` bridge with automatic `close`/`finish` resource teardown, `@fastify/cors` (`Mcp-Session-Id` exposed, `credentials: false`), `@fastify/helmet`, `@fastify/rate-limit`, `/health`, and graceful `SIGINT`/`SIGTERM` shutdown.
5. **PostgreSQL Read-Path Covering Indexes (`008_mcp_server_indexes.sql`):** Index-only scan optimization for per-request MCP Bearer user & safety-profile lookups.
6. **Developer Centre UI (`McpServerStatusCard.tsx`):** Copyable Claude/Cursor/Inspector config card and tool catalogue display.

## Architecture Diagram

![Step 7.1 Remote MCP Server Setup](assets/step_7_1_mcp_server_setup.png)
