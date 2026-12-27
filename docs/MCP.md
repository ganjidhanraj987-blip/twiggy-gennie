# Twiggy Genie — Remote MCP Server (`MCP.md`)

**Server Name:** `twiggy-genie-mcp` · **Version:** `1.0.0` · **MCP Protocol:** `2025-03-26`  
**Transport:** Official `@modelcontextprotocol/sdk` **Streamable HTTP** (`StreamableHTTPServerTransport`, stateless per-request isolation)  
**Endpoint:** `/mcp` (`POST`, `GET`, `DELETE`, `OPTIONS`) · **Discovery:** `GET /mcp/info` · **Health:** `GET /health`

---

## 1. Authentication & Per-User Isolation

External MCP clients (Claude Desktop, Cursor, ChatGPT, Gemini, MCP Inspector, or the competition evaluation runner) authenticate independently of the Genie web frontend using **Bearer JWT tokens only**:

1. **Evaluation Runner:** `POST /api/eval/token` with `{ "diet", "allergens", "city", "budget" }` → returns `{ "token": "<HS256 JWT>" }` bound to a freshly provisioned isolated user.
2. **Registered Users:** `POST /api/auth/login` or `POST /api/auth/mcp-token` → returns a personal Bearer JWT (`tokenType: "bearer"`).
3. **Strict Channel Isolation:** Browser HTTP-only session cookies (`tokenType: "session"`) are **rejected** (`401 UNAUTHORIZED` with RFC 6750 `WWW-Authenticate: Bearer` header). Every `/mcp` request verifies the HS256 signature, issuer, audience, expiry, and live PostgreSQL user existence before instantiating an isolated `McpServer` bound solely to `authUser.userId`.

---

## 2. Registered MCP Tools (All 8 Wired to Shared `@twiggy/commerce` + `@twiggy/policy-engine`)

|  #   | Tool Name            | Purpose                                                                               | Policy / Trust Guardrails                                                                                |
| :--: | :------------------- | :------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------- |
| `01` | `search_restaurants` | Discover restaurants by city, cuisine, budget, rating, spice, diet, allergen & ETA    | Anti-relaxation diet & allergen filters, sanitized descriptions + `_security` untrusted framing          |
| `02` | `get_menu`           | Retrieve categorized restaurant menu, badges, honest allergen notices & spice         | Policy eligibility per user + `_security` untrusted catalog framing                                      |
| `03` | `add_to_cart`        | Add or update a dish in the authenticated user's cart                                 | Enforces `assertDishAllowedForUser()` (open restaurant, available dish, veg/Jain/egg, allergens)         |
| `04` | `view_cart`          | Inspect user's live cart, server-calculated totals, Haversine ETA & validation issues | Strict owner isolation (`authUser.userId`)                                                               |
| `05` | `preview_order`      | Revalidate cart & issue backend-owned, 300s expiring single-use `confirmationId`      | Enforces `requestedBudget`, `budgetOverrideConfirmed`, diet, allergens & `>₹2,000` flag                  |
| `06` | `place_order`        | Atomically place order using valid `confirmationId` inside Serializable TX            | Timing-safe SHA-256 `cartHash`, live DB pricing/policy revalidation, `highValueConfirmed` above `₹2,000` |
| `07` | `track_order`        | Track order status, price snapshots & persistent lifecycle events                     | Owner-only (`403` cross-user) + deterministic multi-hop catch-up sync                                    |
| `08` | `cancel_order`       | Cancel an eligible order with audit reason                                            | Owner-only (`403` cross-user); allowed strictly in `PLACED` / `ACCEPTED`                                 |

---

## 3. Structured Outputs & Error Handling

Every tool returns **both** universal `content: [{ type: "text", text: "<JSON>" }]` and MCP 2025-03-26 `structuredContent`:

- **Success:** `{ "ok": true, "tool": "...", "data": { ... }, "_security"?: { ... }, "meta": { "requestId", "userId", "tokenType", "durationMs", "serverName", "serverVersion", "protocolVersion", "timestamp" } }`
- **Error (`isError: true`):** `{ "ok": false, "tool": "...", "error": { "code", "message", "statusCode", "correlationId", "details" }, "meta": { ... } }`
- **HTTP Transport Guards:** `401` with `WWW-Authenticate`, `405` with `Allow: POST, GET, DELETE, OPTIONS` + JSON-RPC `-32005`, safe post-hijack `-32603` fallback, and automatic `transport.close()` / `server.close()` cleanup on socket `close`/`finish`.

---

## 4. Client Connection Example (Claude Desktop / Cursor / MCP Inspector)

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://<your-persistent-node-host>/mcp",
      "transport": "streamable-http",
      "headers": {
        "Authorization": "Bearer <YOUR_TWIGGY_BEARER_TOKEN>"
      }
    }
  }
}
```

---

## 5. Step 7.2 — Modular Tool Architecture, Annotations & Parity Guarantees

All 8 MCP tools live in `apps/mcp-server/src/tools/` (`types.ts`, `catalog.ts`, `executors.ts`, `index.ts`) and are registered onto `McpServer` in `registerMcpRoute.ts` with MCP `2025-03-26` behavioral annotations:

- **Read-Only & Idempotent (`readOnlyHint: true`, `destructiveHint: false`):** `search_restaurants`, `get_menu`, `view_cart`, `track_order`.
- **Stateful Non-Destructive (`readOnlyHint: false`, `destructiveHint: false`):** `add_to_cart` (supports `increment`, `set`, `replaceCartOnRestaurantMismatch`, and `quantity: 0` removal via `removeCartItemByDishId()`), `preview_order`.
- **Destructive / Irreversible (`destructiveHint: true`):** `place_order`, `cancel_order`.
- **Full Filter Parity:** `search_restaurants` exposes `city`, `query`, `cuisine`, `diet`, `vegOnly`, `excludeAllergens`, `maxBudget`, `maxPrice`, `maxPriceBand`, `maxEtaMinutes`, `minRating`, `minSpiceLevel`, `maxSpiceLevel`, `openOnly`, `sortBy`, `page`, `limit`. `track_order` returns live synced `OrderView` plus deterministic `lifecycle` projection (`progressPercent`, `nextStatus`, `secondsUntilNextTransition`).

---

## 6. Step 7.3 — Formal Tool Contracts Discovery (`GET /mcp/contracts`)

Complete machine-readable contracts for all 8 tools — covering **tool name, description, JSON Schema input schema, required/optional parameters, typed output schema, possible errors with HTTP status & recovery hints, Bearer authorization scope, and backend PolicyEngine validators** — are defined in `packages/contracts/src/mcpToolContracts.ts` and mirrored in `contracts/mcp-tool-contracts.json`:

- `GET /mcp/contracts` — returns the complete 8-tool `McpToolContractsDocument` (`schemaVersion: "2026-01"`).
- `GET /mcp/contracts/:toolName` — returns a single `McpToolContract` (or `404 NOT_FOUND` for unknown tool names).
- See `docs/step-7.3-mcp-tool-contracts.md` for the full human-readable contract specification across all 9 dimensions.

---

## 7. Step 7.4 — Multi-Channel MCP Testing (Independent of Genie Web Auth)

External clients authenticate strictly via `Authorization: Bearer <token>` (minted via `POST /api/eval/token` or `POST /api/auth/mcp-token`) and never rely on Genie browser cookies:

1. **MCP Inspector:** `docs/mcp-clients/mcp-inspector.config.json` · `pnpm mcp:inspector`
2. **Claude Desktop:** `docs/mcp-clients/claude-desktop.config.json`
3. **Cursor IDE:** `docs/mcp-clients/cursor.mcp.json`
4. **Standalone External CLI Test Client:** `apps/mcp-server/src/testing/client.ts` + `scripts/mcp-test-client.ts` · `pnpm mcp:test-client`
5. **Automated Live Streamable HTTP Integration Tests:** `tests/integration/mcp-integration.test.ts` · `pnpm test:mcp`

---

## 8. Step 7.5 — Adversarial MCP Security Tests & Phase 07 Sign-Off

All 9 mandatory MCP security attack vectors are automated over real localhost Streamable HTTP sockets (`tests/security/mcp-security.test.ts` · `pnpm test:security`) and runnable against live deployments (`scripts/mcp-security-audit.ts` · `pnpm mcp:security-audit`):

1. Missing token → `401 UNAUTHORIZED` + `WWW-Authenticate: Bearer`
2. Invalid / tampered / wrong-secret / `alg=none` / cookie-only / session-JWT token → `401 UNAUTHORIZED`
3. Expired token → `401 UNAUTHORIZED` (`TOKEN_EXPIRED`)
4. User A accessing User B's cart (including spoofed `userId` injection) → Strictly isolated to User A's empty cart
5. User A tracking or cancelling User B's order → `403 FORBIDDEN`
6. Invalid / forged confirmationId & cross-user confirmation theft → `404 CONFIRMATION_INVALID_OR_EXPIRED` / `403 FORBIDDEN`
7. Reused confirmationId → `409 CONFIRMATION_ALREADY_USED`
8. Expired confirmationId & cart-modified confirmation → `409 CONFIRMATION_INVALID_OR_EXPIRED` / `409 CART_MODIFIED_AFTER_PREVIEW`
9. Invalid tool inputs across all 8 MCP tools → `400 VALIDATION_ERROR` before commerce execution

**Phase 07 (Remote MCP Server Engineering) Sign-Off Complete (Steps 7.1–7.5).**

---

## 9. Production Connection & Verification Checklist (Phase 12)

1. **Verify Endpoint Health:** `curl https://<your-persistent-node-host>/mcp/info` → confirms `protocolVersion: "2025-03-26"`, `transport: "streamable-http"`, and all `8` tools.
2. **Mint a Fresh Bearer Token:** `POST https://<your-persistent-node-host>/api/eval/token` → returns `{ "token": "..." }`.
3. **Connect External Client:** Paste the config from [`docs/mcp-clients/claude-desktop.config.json`](mcp-clients/claude-desktop.config.json) or [`docs/mcp-clients/cursor.mcp.json`](mcp-clients/cursor.mcp.json) with your production `https://<host>/mcp` URL and Bearer token.
4. **Run Independent E2E Verification (Zero Frontend):**
   ```bash
   E2E_EXTERNAL_SERVERS=1 E2E_API_URL=https://<host> E2E_MCP_URL=https://<host>/mcp pnpm test:e2e:mcp
   ```
