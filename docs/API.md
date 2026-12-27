# Twiggy Genie — Complete Commerce & Platform API Reference (`API.md`)

**API Version:** `1` (`x-api-version: 1`) · **Total Documented Operations:** `79`  
**Machine-Readable Spec:** `GET /api/openapi.json` ([`docs/openapi.json`](openapi.json)) · **Postman Collection:** [`docs/twiggy-commerce.postman_collection.json`](twiggy-commerce.postman_collection.json) · **Typed SDK:** `packages/contracts/src/commerceClient.ts`  
**Route Prefixes:** `/api/*` (canonical competition contract) and `/api/v1/*` (versioned parity alias)

---

## 1. Conventions, Headers & Rate-Limit Tiers

- **Correlation & Versioning:** Every response includes `x-correlation-id` and `X-API-Version: 1`.
- **Error Envelope:** `{ "error": { "code": "<ERROR_CODE>", "message": "...", "correlationId": "...", "details"?: { ... } } }` (production 5xx stack details are masked behind `INTERNAL_ERROR`).
- **5-Tier Rate Limiting (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`):**
  - Global `/api/*`: `200 req/min`
  - Auth (`/api/auth/login`, `/api/auth/signup`): `20 req/min`
  - Account Security (`/api/auth/change-password`, `/api/auth/mcp-token`): `10 req/min`
  - Evaluation Token (`POST /api/eval/token`): `120 req/min`
  - Remote MCP (`ALL /mcp`): `120 req/min`

---

## 2. Core Mandatory Commerce Endpoints (Step 5.6)

| Method   | Endpoint                    |   Auth   | Purpose                                                                         | Paired MCP Tool      |
| :------- | :-------------------------- | :------: | :------------------------------------------------------------------------------ | :------------------- |
| `GET`    | `/api/restaurants`          | Optional | Search & filter restaurants (city, cuisine, veg/Jain, price, rating, ETA, open) | `search_restaurants` |
| `GET`    | `/api/restaurants/:id`      | Optional | Restaurant detail with sanitized description & deterministic ETA                | —                    |
| `GET`    | `/api/restaurants/:id/menu` | Optional | Category-grouped menu with dietary badges, honest allergen notices & spice      | `get_menu`           |
| `GET`    | `/api/cart`                 | Required | View authenticated user active cart, server pricing & validation state          | `view_cart`          |
| `POST`   | `/api/cart/items`           | Required | Add dish after backend PolicyEngine validation                                  | `add_to_cart`        |
| `PATCH`  | `/api/cart/items/:id`       |  Owner   | Update cart item quantity (`0` removes) & bump `cart.version`                   | —                    |
| `DELETE` | `/api/cart/items/:id`       |  Owner   | Remove dish from cart & invalidate pending confirmations                        | —                    |
| `POST`   | `/api/orders/preview`       | Required | Revalidate cart & issue expiring single-use `confirmationId` (`300s` TTL)       | `preview_order`      |
| `POST`   | `/api/orders`               | Required | Atomically place order using `confirmationId` inside Serializable TX            | `place_order`        |
| `GET`    | `/api/orders/:id`           |  Owner   | Track deterministic order status & persistent event timeline                    | `track_order`        |
| `POST`   | `/api/orders/:id/cancel`    |  Owner   | Cancel eligible order (`PLACED` or `ACCEPTED` only)                             | `cancel_order`       |

---

## 3. Complete Endpoint Catalog (`79` OpenAPI 3.1.0 Operations)

### Health, Readiness & Spec Discovery

- `GET /api/health` — Liveness probe (`status: "ok"`, `mcpMounted: true`)
- `GET /api/ready` — Production readiness probe verifying live PostgreSQL connectivity (`SELECT 1` → `200` / `503`)
- `GET /api/openapi.json` — Live OpenAPI 3.1.0 specification

### Identity, Onboarding, Profile & Evaluation Token (Phase 04)

- `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password`, `POST /api/auth/mcp-token`
- `POST /api/eval/token` — Provisions isolated eval user (`{ diet, allergens, city, budget }`) and returns `{ "token": "<HS256 JWT>" }`
- `GET /api/profile`, `PATCH /api/profile`, `POST /api/profile/onboarding`
- `GET/POST /api/addresses`, `PATCH/DELETE /api/addresses/:id`, `POST /api/addresses/:id/default`
- `GET/POST /api/preferences`, `DELETE /api/preferences/:id`

### Extended Discovery, Cart, Orders & Deterministic Simulator (Phases 05–06)

- `GET /api/dishes/:id`, `GET /api/delivery/estimate`
- `DELETE /api/cart`, `POST /api/cart/validate`, `POST /api/cart/prune-incompatible`
- `GET /api/orders`, `PATCH /api/orders/:id/status`
- `GET /api/orders/confirmations`, `GET /api/orders/confirmations/:confirmationId`, `POST /api/orders/confirmations/:confirmationId/revoke`
- `GET /api/orders/simulator/config`, `GET /api/orders/:id/lifecycle`, `POST /api/orders/:id/simulate-advance`

### Centralized Policy Engine Inspection & Audit (Phase 06)

- `POST /api/policy/evaluate`, `GET /api/policy/audit`
- `GET /api/policy/dietary/matrix`, `POST /api/policy/dietary/check`
- `GET /api/policy/allergens/catalog`, `POST /api/policy/allergens/check`
- `GET /api/policy/budget/rules`, `POST /api/policy/budget/evaluate`
- `GET /api/policy/prompt-injection/rules`, `POST /api/policy/prompt-injection/inspect`

### Remote MCP Transport & Contracts (Phase 07)

- `ALL /mcp` — Streamable HTTP Bearer JWT transport (see [`docs/MCP.md`](MCP.md))
- `GET /mcp/info`, `GET /mcp/contracts`, `GET /mcp/contracts/:toolName`

### Genie AI Agent, Streaming, Clarification, Approval & Memory (Phase 08)

- `GET /api/genie/model/status`, `POST /api/genie/model/probe`, `POST /api/genie/chat/stream` (SSE)
- `GET /api/genie/architecture`, `POST /api/genie/orchestrate`, `POST /api/genie/intent/extract`
- `POST /api/genie/conversations`, `GET /api/genie/conversations`, `GET /api/genie/conversations/:id`
- `POST /api/genie/clarify`
- `POST /api/genie/approval/prepare`, `POST /api/genie/approval/confirm`
- `GET /api/genie/memory`, `POST /api/genie/memory/propose`, `POST /api/genie/memory/confirm`

### Advanced & Bonus Capabilities (Phase 10)

- **Live Order Tracking SSE (`10.1`):** `GET /api/orders/stream`, `GET /api/orders/:id/stream`
- **Usual-Order Preference Memory (`10.2`):** `GET /api/genie/memory/usual`, `POST /api/genie/memory/usual/reorder`
- **Hinglish & Multilingual (`10.3`):** `POST /api/genie/multilingual/normalize`
- **Voice Ordering (`10.4`):** `POST /api/genie/voice/turn`
- **Weather & Time-of-Day Contextual Discovery (Chat 3 Bonus):** `GET /api/restaurants/contextual`, `GET /api/genie/contextual`
- **Role-Gated Admin Console (Chat 4):** `GET /api/admin/overview`, `PATCH /api/admin/restaurants/:id/status`, `PATCH /api/admin/dishes/:id/availability`, `GET /api/admin/images`, `GET /api/admin/audit-logs`
- **Collaborative Group Ordering (`10.5`):** `POST/GET /api/group-orders`, `GET /api/group-orders/invite/:inviteCode`, `POST /api/group-orders/join`, `GET /api/group-orders/:id`, `POST /api/group-orders/:id/items`, `PATCH/DELETE /api/group-orders/:id/items/:itemId`, `POST /api/group-orders/:id/preview`, `POST /api/group-orders/:id/confirm`, `POST /api/group-orders/:id/cancel`

---

## 4. Key Request / Response Examples

### Server-Verified Order Preview (`POST /api/orders/preview`)

```json
{
  "confirmationId": "conf_cm5x9...",
  "expiresAt": "2026-12-24T08:05:00.000Z",
  "expiresInSeconds": 300,
  "cartVersion": 3,
  "cartHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "restaurant": {
    "id": "R001",
    "name": "Chaat Hub 1",
    "city": "Bengaluru",
    "isOpen": true,
    "estimatedMinutes": 24
  },
  "pricing": {
    "currency": "INR",
    "subtotal": 200,
    "deliveryFee": 30,
    "taxAmount": 10,
    "total": 240,
    "requiresHighValueConfirm": false
  },
  "requiresHighValueConfirm": false
}
```

### Confirm & Place Order (`POST /api/orders`)

```json
{
  "confirmationId": "conf_cm5x9...",
  "highValueConfirmed": false
}
```
