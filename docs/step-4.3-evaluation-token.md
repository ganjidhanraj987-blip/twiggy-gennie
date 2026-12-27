# Step 4.3 — Evaluation Token Endpoint (`POST /api/eval/token`) & Real `/mcp` Bearer Auth

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 04 (Authentication & User Management) → Step 4.3  
**Machine-Readable Contract:** `contracts/eval-token.contract.json`  
**Visual Architecture:** `docs/assets/step_4_3_eval_token_flow.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Implement the exact mandatory competition evaluation contract required by the evaluator's 15 hidden ordering tasks and automated MCP test harness:

```http
POST /api/eval/token
Content-Type: application/json

{ "diet": "veg", "allergens": ["peanuts"], "city": "Hyderabad", "budget": 500 }
```

Response (`200 OK`):

```json
{ "token": "<HS256 signed JWT>" }
```

Every call must atomically provision a brand-new isolated user (`isEvalUser = true`), profile, delivery anchor, and empty cart, and issue a Bearer token accepted directly by the remote `/mcp` Streamable HTTP server and protected `/api/*` endpoints.

## 2. Technical Architecture (Element 2)

- **Isolated User Provisioning (`apps/api/src/services/evalTokenService.ts`):**
  - `prepareEvalUserProvisioning()` parses the payload through `EvalTokenRequestSchema`, normalizes allergen aliases (`"peanuts"` → `"peanut"`), defaults omitted/null budget to `₹500` (matching 39/40 sample intents), resolves deterministic `CITY_CENTROIDS[city]` coordinates, and creates a collision-free synthetic email (`eval_<hex>@eval.twiggy.local`).
  - `issueEvaluationToken()` atomically inserts `User` (`isEvalUser: true`, non-login password sentinel) + `UserProfile` (`onboardingCompleted: true`) + `UserAddress` + `Cart` (`version: 1`) inside `withTransaction()`, then signs a 24-hour HS256 JWT with `tokenType: "eval"`.
- **Real `/mcp` Bearer Authentication (`apps/mcp-server/src/auth.ts` & `registerMcpRoute.ts`):**
  - Replaces the Step 2.2 placeholder with cryptographic HS256 JWT verification (`verifyMcpBearerHeader`) + live PostgreSQL user lookup (`authenticateMcpRequest`).
  - Accepts `"eval"` and `"bearer"` tokens while rejecting missing/invalid/expired tokens, deleted users, and browser cookie `"session"` tokens before calling `reply.hijack()`.

## 3. File & Folder Structure Added/Updated in Step 4.3 (Element 3)

- Shared contracts:
  - Cleaned & hardened `packages/contracts/src/schemas.ts` (deduplicated type exports + resilient `EvalTokenRequestSchema` normalization)
- Backend API (`apps/api`):
  - `apps/api/src/services/evalTokenService.ts` — `prepareEvalUserProvisioning()` & `issueEvaluationToken()`
  - `apps/api/src/routes/evalToken.ts` — `POST /api/eval/token` & `/api/v1/eval/token` (`120 req/min`)
  - Updated `apps/api/src/app.ts` to mount `registerEvalTokenRoutes(app)`
- Remote MCP server (`apps/mcp-server`):
  - `apps/mcp-server/src/auth.ts` — `extractBearerToken`, `verifyMcpBearerHeader`, `authenticateMcpRequest`
  - Updated `apps/mcp-server/src/registerMcpRoute.ts`, `src/index.ts`, and `package.json` (`@twiggy/database`)
- Tests, contracts, visuals & validators:
  - `tests/unit/eval-token.test.ts`, `contracts/eval-token.contract.json`, `docs/assets/step_4_3_eval_token_flow.png`, `docs/step-4.3-evaluation-token.md`, `scripts/validate_eval_token.py`

## 4. Security & Isolation Guarantees (Element 8)

- **Strict Per-Task Isolation:** Calling `POST /api/eval/token` twice with identical parameters always creates two distinct PostgreSQL `users` and two separate `carts` — eliminating cross-test state contamination.
- **Channel Separation:** `tokenType: "eval"` tokens work on `Authorization: Bearer` for `/mcp` and `/api/*`, are rejected if placed inside a browser cookie (`twiggy_session`), and eval accounts are blocked from `/api/auth/login`.
- **No Browser Session Leakage into `/mcp`:** `verifyMcpBearerHeader()` explicitly rejects `tokenType: "session"` tokens so MCP clients must authenticate with dedicated Bearer or eval tokens.

## 5. Testing Commands & Acceptance Criteria (Element 9)

```powershell
# 1. Automated Step 4.3 + monorepo integrity validators
python scripts/validate_eval_token.py
python scripts/validate_monorepo.py

# 2. Typecheck, lint & run Vitest unit suite (including eval-token.test.ts)
pnpm install
pnpm ci:check

# 3. Live smoke test against running API + /mcp (PowerShell)
$res = Invoke-RestMethod -Method Post -Uri "http://localhost:4000/api/eval/token" `
  -ContentType "application/json" `
  -Body '{"diet":"veg","allergens":["peanuts"],"city":"Hyderabad","budget":500}'
$res.token

# Verify issued token against /api/profile
Invoke-RestMethod -Method Get -Uri "http://localhost:4000/api/profile" `
  -Headers @{ Authorization = "Bearer $($res.token)" }
```

## 6. Next-Step Dependencies (Element 10)

- **Next Step (Step 4.4 — User Profile Settings & Phase 04 Sign-Off):** Build the full `/profile` settings experience covering profile editing, dietary/allergen updates, multi-address management (`GET`/`POST`/`PATCH`/`DELETE /api/addresses`), default budget, confirmed preference history (`GET`/`POST`/`DELETE /api/preferences`), and account password/security controls.
