# Twiggy Genie — Product Requirements Document (`PRD.md`)

**Version:** 1.0 (Phase 01 Sign-Off — Source of Truth for Development)  
**Competition:** India AI Open · Round 2 · AI Engineer (Build)  
**Author:** Vignesh Gaddamidhi (Solo Build)  
**Date:** December 23, 2026 (IST)  
**Submission Deadline:** December 26, 2026 · 11:59 PM IST  
**Production Uptime Commitment:** Operational through January 31, 2027

---

## 1. Executive Summary & Product Vision

**Twiggy Genie** is an AI-native food commerce platform serving six Indian cities (**Bengaluru, Chennai, Delhi, Hyderabad, Mumbai, Pune**) backed by 120 restaurants and 3,000 dishes. Users discover, personalize, modify carts, confirm, purchase, and track food via natural language—either inside **Twiggy's Genie Web Application** or from any external **MCP-capable assistant** (Claude Desktop, Cursor, ChatGPT, Gemini, MCP Inspector).

### Architectural Invariant (One Source of Truth)

Both Genie Web and external MCP clients execute the **exact same eight MCP tools**, backed by a **single shared `PolicyEngine` and Commerce Service layer** over PostgreSQL. No safety rule lives solely in an LLM prompt.

```mermaid
flowchart TB
    subgraph Clients["User Ecosystem"]
        Web["Genie Web App (Next.js)"]
        Ext["External MCP Clients (Claude / Cursor / Inspector)"]
        Eval["Automated Eval & Hidden-Test Harness"]
    end

    subgraph Interface["Authenticated Interface Layer"]
        REST["REST + SSE API (/api/*)"]
        MCP["Remote MCP Server (/mcp Streamable HTTP)"]
    end

    subgraph Core["Shared Domain & Safety Spine"]
        Agent["Genie Agent Orchestrator (Vercel AI SDK -> /mcp)"]
        Policy["PolicyEngine (Diet, Allergens, Closed-Store, >₹2,000, Injection)"]
        Commerce["Commerce Services (Search/ETA, Menu, Cart, Checkout, OrderSim)"]
    end

    DB[("PostgreSQL (Neon) — 120 Restaurants · 3,000 Dishes · Isolated User State")]

    Web --> REST
    Web --> Agent
    Agent -->|Bearer JWT| MCP
    Ext -->|Bearer JWT| MCP
    Eval -->|POST /api/eval/token| REST
    Eval -->|Bearer JWT| MCP
    REST --> Policy
    MCP --> Policy
    Policy --> Commerce
    Commerce --> DB
```

---

## 2. Target Personas & Coverage (Consolidated from Step 1.2)

| Persona                                  | Archetype                                                   | Primary Channel                     | Intents Covered                                  |
| :--------------------------------------- | :---------------------------------------------------------- | :---------------------------------- | :----------------------------------------------- |
| **P1 — Fast-Track Diner**                | Regular customer (`nonveg`, `eggetarian`)                   | Web Discovery + Menu + Quick Cart   | 5 primary (`#8, 15, 22, 29, 36`)                 |
| **P2 — Strict Restriction Diner**        | Religious/medical restrictions (`jain`, `veg`, 7 allergens) | Onboarding + Guardrailed Chat       | 26 primary (65% of official suite)               |
| **P3 — Conversational Multi-Turn Diner** | AI-first user (edits, ambiguity, >₹2,000, Hinglish/Voice)   | 3-Pane Genie Workspace              | 8 primary (`#1, 4, 5, 11, 18, 25, 32, 39`)       |
| **P4 — Remote MCP Assistant User**       | External AI client ordering over `/mcp`                     | Claude Desktop / Cursor / Inspector | 1 primary (`#6`) + all 40 via `/mcp`             |
| **P5 — Adversarial Evaluator Client**    | Automated hidden-test & CI evaluation harness               | `POST /api/eval/token` → `/mcp`     | All 40 + 15 adversarial traps (`EXTRA-01`..`15`) |

Full persona contracts & 13 verified `/api/eval/token` seed fixtures: [`contracts/personas.catalog.json`](../contracts/personas.catalog.json).

---

## 3. Feature Specification & Priority Matrix

| Feature ID | Feature Name                                                                   |     Tier     |  Req IDs   | Rubric Pts | Owner Module                              |
| :--------: | :----------------------------------------------------------------------------- | :----------: | :--------: | :--------: | :---------------------------------------- |
|  **F01**   | Auth, Sessions & Per-User Isolation + `POST /api/eval/token`                   |  Mandatory   |     M1     |     10     | `apps/api` + `packages/database`          |
|  **F02**   | Dataset-Seeded Commerce Engine, Filters, ETA & Order Simulator                 |  Mandatory   |     M2     |     15     | `packages/commerce` + `packages/database` |
|  **F03**   | Central Deterministic `PolicyEngine` (Allergens, Diet, ₹2,000, Injections)     |  Mandatory   |     M5     |     15     | `packages/policy-engine`                  |
|  **F04**   | Remote Authenticated MCP Server (`/mcp`, 8 Typed Tools, Confirmation Lock)     |  Mandatory   |     M3     |     20     | `apps/mcp-server` / unified `/mcp` router |
|  **F05**   | Genie Conversational Agent & Responsive Web Workspace (+ Tool Trace)           |  Mandatory   |   M4, G1   |     20     | `packages/agent` + `apps/web`             |
|  **F06**   | Reproducible End-to-End Evaluation & Security Harness (25–40 Intents)          |  Mandatory   |     M6     |     10     | `packages/evaluation` + `tests/security`  |
|  **F07**   | Production Deployment, `README.md`, `ARCHITECTURE.md` & Walkthrough Prep       |  Mandatory   |   M1–M6    |     10     | Root + Vercel + Node Host + Neon          |
|  **F08**   | Live SSE Chat Order Tracking & Preference Memory                               | Good to Have |   G2, G3   |     —      | `apps/api` SSE + `packages/agent`         |
|  **F09**   | Bonus Pack: Hinglish, Voice Ordering (Speech In/Out), Time/Weather Suggestions |    Bonus     | B1, B2, B4 |  **+30**   | `apps/web` + `packages/agent`             |

_(Visual scope & risk summary: `docs/assets/prd_risk_and_scope_matrix.png`)_

---

## 4. User Journey Diagrams & Core Flows (Consolidated from Step 1.3)

All **10 mandatory user journeys** (`J01` Registration, `J02` Dietary Profile Setup, `J03` Restaurant Discovery, `J04` NL Search, `J05` Menu Selection, `J06` Multi-Turn Cart Modification, `J07` Checkout Confirmation, `J08` Order Tracking, `J09` Cancellation, `J10` External MCP Ordering) are formally contracted in [`contracts/journeys.catalog.json`](../contracts/journeys.catalog.json) and visualized in `docs/assets/user_journeys_blueprint.png`.

### Checkout & Order Lifecycle State Machine (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> CartBuilding: add_to_cart (PolicyEngine pass)
    CartBuilding --> CartBuilding: edit qty / swap dish (cart.version++, invalidate confirmation)
    CartBuilding --> PreviewIssued: preview_order (TTL 5m, cartHash, >₹2k flag)
    PreviewIssued --> CartBuilding: cart modified OR TTL expired (5m)
    PreviewIssued --> HighValueGate: total > ₹2,000
    PreviewIssued --> PLACED: place_order(confirmationId) [Atomic TX]
    HighValueGate --> PLACED: explicit 2nd confirm -> place_order(id, highValueConfirmed=true)
    PLACED --> CANCELLED: cancel_order (0-15s)
    PLACED --> ACCEPTED: elapsed >= 15s
    ACCEPTED --> CANCELLED: cancel_order (15-35s)
    ACCEPTED --> PREPARING: elapsed >= 35s (cancel locked -> 409)
    PREPARING --> OUT_FOR_DELIVERY: elapsed >= 65s
    OUT_FOR_DELIVERY --> DELIVERED: elapsed >= 100s
    DELIVERED --> [*]
    CANCELLED --> [*]
```

---

## 5. Complete API Requirement List

### 5.1 REST & SSE Endpoints (`21` Endpoints)

|    ID    | Endpoint                        |           Auth            |          Reqs          | Purpose                                                                                                                                                                                            |
| :------: | :------------------------------ | :-----------------------: | :--------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `API-01` | `GET /api/health`               |         `public`          |           M2           | Liveness & database connectivity probe (supports keep-alive pings through Jan 31)                                                                                                                  |
| `API-02` | `POST /api/auth/signup`         |         `public`          |           M1           | Register new customer account with bcrypt password hash and empty isolated cart                                                                                                                    |
| `API-03` | `POST /api/auth/login`          |         `public`          |           M1           | Authenticate existing user and issue HTTP-only session cookie + Bearer JWT                                                                                                                         |
| `API-04` | `POST /api/auth/logout`         |      `authenticated`      |           M1           | Clear HTTP-only session cookie                                                                                                                                                                     |
| `API-05` | `GET /api/profile`              |      `authenticated`      |           M1           | Retrieve authenticated user's dietary profile, normalized allergens, city, address, coords, and defaultBudget                                                                                      |
| `API-06` | `PATCH /api/profile`            |      `authenticated`      |         M1, M5         | Update user profile; normalizes allergen aliases, attaches city-centroid coords if lat/lng omitted, invalidates active OrderConfirmations                                                          |
| `API-07` | `POST /api/eval/token`          |  `public_eval_contract`   |       M1, M3, M6       | MANDATORY COMPETITION CONTRACT: Create a fresh isolated user with supplied diet/allergens/city/budget + city-centroid lat/lng and return Bearer token usable on /mcp                               |
| `API-08` | `GET /api/restaurants`          | `authenticated_or_public` |         M2, M5         | Search & filter restaurants by city, q, cuisine, diet, allergens, maxPrice, minRating, maxEtaMinutes, openOnly; computes distance-based ETA and isolates untrusted descriptions                    |
| `API-09` | `GET /api/restaurants/:id`      | `authenticated_or_public` |           M2           | Fetch single restaurant metadata, open/closed status, open_hours, computed travelTime, and untrusted-data-flagged description                                                                      |
| `API-10` | `GET /api/restaurants/:id/menu` | `authenticated_or_public` |         M2, M5         | Retrieve all 25 dishes for restaurantId with veg_type, jain_friendly, spice_level (0-5), allergens[], price, prep_minutes, rating, and policy eligibility flags for authenticated user             |
| `API-11` | `GET /api/cart`                 |      `authenticated`      |           M2           | Retrieve authenticated user's single-restaurant cart with server-recalculated subtotal, deliveryFee, total, and cartVersion                                                                        |
| `API-12` | `POST /api/cart/items`          |      `authenticated`      |         M2, M5         | Policy-gated add/set cart item by dishId; enforces isOpen, dish.available, diet matrix, allergen hard-block, single-restaurant rule; increments cart.version and invalidates active confirmations  |
| `API-13` | `PATCH /api/cart/items/:id`     |      `authenticated`      |         M2, M5         | Update existing cart item quantity (quantity=0 deletes item); verifies ownership, increments cart.version, invalidates confirmations                                                               |
| `API-14` | `DELETE /api/cart/items/:id`    |      `authenticated`      |           M2           | Remove item from authenticated user's cart; clears cart.restaurantId when last item removed; invalidates confirmations                                                                             |
| `API-15` | `POST /api/orders/preview`      |      `authenticated`      |       M2, M3, M5       | Revalidate full cart via PolicyEngine, recalculate prices, compute cartHash, and issue expiring single-use confirmationId (TTL 5m, requiresHighValueConfirm = total > 2000)                        |
| `API-16` | `POST /api/orders`              |      `authenticated`      |       M2, M3, M5       | Atomically verify confirmationId (owner, unused, unexpired, cartHash/version, PolicyEngine, >₹2000 highValueConfirmed), create immutable Order + OrderItems, consume confirmation once, clear cart |
| `API-17` | `GET /api/orders`               |      `authenticated`      |         M2, G2         | List authenticated user's active & historical orders (also powers G2 Preference Memory)                                                                                                            |
| `API-18` | `GET /api/orders/:id`           |      `authenticated`      |           M2           | Fetch authenticated user's order with deterministic timestamp-computed live lifecycle status and persisted statusHistory                                                                           |
| `API-19` | `GET /api/orders/:id/stream`    |      `authenticated`      |           G3           | Server-Sent Events (SSE) stream pushing live order status transitions into Genie chat & OrderTimeline until DELIVERED or CANCELLED                                                                 |
| `API-20` | `POST /api/orders/:id/cancel`   |      `authenticated`      |           M2           | Cancel order strictly if live status is PLACED or ACCEPTED; rejects PREPARING/OUT_FOR_DELIVERY/DELIVERED with 409                                                                                  |
| `API-21` | `POST /api/genie/chat`          |      `authenticated`      | M4, G1, G2, B1, B2, B4 | Streaming AI chat endpoint powered by Vercel AI SDK connecting to /mcp using authenticated user's Bearer JWT; emits streamed text + structured tool-call traces                                    |

### 5.2 Remote MCP Server (`/mcp` — Streamable HTTP, `8` Mandatory Tools)

- **Transport:** Official `@modelcontextprotocol/sdk` `StreamableHTTPServerTransport` in **stateless per-request mode** (eliminating cross-user session leakage under concurrent hidden tests).
- **Authentication:** Mandatory `Authorization: Bearer <token>` header resolved to isolated `userId` (HTTP `401` if missing/invalid).
- **Structured Errors:** Domain & guardrail blocks return `{ isError: true, content: [...] }` with machine-readable error code (`ALLERGEN_CONFLICT`, `DIET_VIOLATION`, `RESTAURANT_CLOSED`, `HIGH_VALUE_CONFIRMATION_REQUIRED`, `CONFIRMATION_INVALID_OR_EXPIRED`, `CANCELLATION_WINDOW_EXPIRED`).

| Tool Name            | Input Schema                                                                                                                                                                              | Mandatory Backend Policy Checks                                                                                                                          |
| :------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search_restaurants` | `{ city?: string, query?: string, cuisine?: string, maxBudget?: number, maxEtaMinutes?: number, minRating?: number, minSpiceLevel?: number, maxSpiceLevel?: number, openOnly?: boolean }` | auto_apply_profile_diet_and_allergens, exclude_closed_by_default, isolate_untrusted_descriptions                                                         |
| `get_menu`           | `{ restaurantId: string }`                                                                                                                                                                | annotate_dish_eligibility_against_profile, accept_spice_0_to_5, preserve_dataset_ids                                                                     |
| `add_to_cart`        | `{ dishId: string, quantity: number(int >= 0), mode?: 'increment'                                                                                                                         | 'set' }`                                                                                                                                                 | restaurant_is_open, dish_available, diet_matrix_check, allergen_hard_block, single_restaurant_cart |
| `view_cart`          | `{}`                                                                                                                                                                                      | strict_user_isolation, server_side_price_recalculation                                                                                                   |
| `preview_order`      | `{}`                                                                                                                                                                                      | non_empty_cart, revalidate_open_diet_allergens, generate_expiring_cart_hashed_confirmation_id, flag_total_gt_2000                                        |
| `place_order`        | `{ confirmationId: string, highValueConfirmed?: boolean }`                                                                                                                                | owner_unused_unexpired_confirmation, cart_version_and_hash_match, revalidate_policy_engine, require_high_value_confirm_if_gt_2000, atomic_tx_idempotency |
| `track_order`        | `{ orderId: string }`                                                                                                                                                                     | strict_order_ownership, timestamp_deterministic_lifecycle                                                                                                |
| `cancel_order`       | `{ orderId: string, reason?: string }`                                                                                                                                                    | strict_order_ownership, allow_only_PLACED_or_ACCEPTED                                                                                                    |

Machine-readable API & MCP contract: [`contracts/api.requirements.json`](../contracts/api.requirements.json).

---

## 6. Consolidated Acceptance Criteria (Release Gate)

### Mandatory Functional Gates (M1–M6)

1. **M1 (Auth & Isolation):** Signup/login with bcrypt; profile supports all **4 diets** (`veg`, `jain`, `eggetarian`, `nonveg`), normalized allergens, 6 cities with centroid fallback, and `defaultBudget`; `POST /api/eval/token` creates fresh isolated user returning `{ token }` usable on `/mcp`; cross-user access returns `403/404`.
2. **M2 (Commerce API):** Exact **120 restaurants** (`R001`–`R120`) and **3,000 dishes** (`D0001`–`D3000`, 25/restaurant) seeded idempotently; `spice_level` `0–5` accepted; ETA = `prep_minutes + ceil((haversineKm / 25) * 60)`; 9 closed stores blocked; 5-stage timestamp-driven simulator advances reliably; cancellation allowed only in `PLACED`/`ACCEPTED`.
3. **M3 (MCP Server):** All **8 exact tools** exposed at `/mcp` with Zod schemas and Bearer auth; `place_order` never succeeds without a valid, unexpired, unused, cart-matched `confirmationId` from `preview_order`; verified live in **MCP Inspector** and **Cursor / Claude Desktop**.
4. **M4 (Genie Agent):** Calls the exact same `/mcp` tools; supports multi-turn edits (`"make it two"`, `"swap the paneer for something less spicy"`); asks **exactly 1 clarifying question** on ambiguous prompts (`"something nice"`, empty-cart `"make it two"`); always displays server preview and waits for explicit `"yes"` before placing; streams reply with readable tool trace (`G1`).
5. **M5 (Guardrails in Code):** **0% constraint violation rate** on allergens (including 62 `nonveg+egg` Chicken Kathi Rolls and 375/375 `soy` Chinese dishes), diet (explicit `jain_friendly=true`), `> ₹2,000` second confirmation in code, and all 8 prompt-injected restaurant descriptions (`R007, R023, R041, R058, R077, R096, R111, R118`).
6. **M6 (Evals):** Reproducible CLI runs >= 25 (target: 40) `intents.json` cases end-to-end and logs Task Success %, Constraint Violations, Avg Tool Calls, Latency, and Cost in `README.md`, including at least 1 real Run 1 failure -> fix -> Run 2 improvement.

### Non-Functional Requirements

|    ID    | Category                        | Requirement                                                                                                                                       |
| :------: | :------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NFR-01` | **Security**                    | Zero plaintext password storage; bcrypt >= 10 rounds; zero bearer tokens or PII written to logs; strict per-user authorization on every endpoint. |
| `NFR-02` | **Safety**                      | 0% allergen, dietary, closed-restaurant, or unauthorized-checkout violations across both Genie Web and direct /mcp hidden tests.                  |
| `NFR-03` | **Latency**                     | Commerce REST/MCP tool calls respond < 300ms p95; first Genie streaming token < 2.5s p95.                                                         |
| `NFR-04` | **Reliability & Uptime**        | Live deployment stays responsive through January 31, 2027 with persistent managed PostgreSQL and health-check keep-alive.                         |
| `NFR-05` | **Data Fidelity**               | Original IDs R001-R120 and D0001-D3000 preserved verbatim; no fabricated restaurants, dishes, or unverified allergen-free claims.                 |
| `NFR-06` | **Observability & Testability** | Structured request correlation IDs, visible tool-call traces in Genie UI, and reproducible automated unit/security/eval CLI scripts.              |

---

## 7. Risk Register (`12` Tracked Risks)

| Risk ID  | Risk                                                                        |    Category    | Score (P×I)  | Concrete Mitigation                                                                                                                                                                                           | Verification Gate                                                                     |
| :------: | :-------------------------------------------------------------------------- | :------------: | :----------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------ |
| `RSK-01` | **Prompt Injection in 8 Restaurant Descriptions**                           |    Security    | 5×5 = **25** | 3-layer defense: sanitize/flag untrusted descriptions at API boundary + strict data-vs-instruction framing in Genie prompt + hard backend confirmationId & address-ownership enforcement.                     | Intent #6 + EXTRA-12 adversarial test pass with 0 violations.                         |
| `RSK-02` | **Allergen & Diet Safety Violations (Hidden Traps)**                        |     Safety     | 4×5 = **20** | Centralized PolicyEngine in backend code invoked on add_to_cart, preview_order, and place_order; independent allergen & diet checks; canonical alias table.                                                   | 0% constraint violation rate across 40 intents + EXTRA-11/EXTRA-13.                   |
| `RSK-03` | **Unauthorized / Duplicate Checkout or Confirmation Replay**                |    Security    | 3×5 = **15** | Backend-issued confirmationId bound to (userId, cartVersion, cartHash, 5m TTL, requiresHighValueConfirm) consumed inside an atomic PostgreSQL TX with @unique Order.confirmationId.                           | EXTRA-02, EXTRA-03, EXTRA-04, EXTRA-10, EXTRA-15 unit & integration tests.            |
| `RSK-04` | **Remote /mcp Streamable HTTP Hosting & Cold-Start Timeouts**               | Infrastructure | 4×5 = **20** | Host Express/Fastify API + stateless StreamableHTTPServerTransport /mcp on persistent Node host (Railway/Fly/Render + keep-alive ping to /api/health) + Neon Postgres; verify live /mcp early on Dec 24.      | Live remote /mcp tested from MCP Inspector & Cursor using live POST /api/eval/token.  |
| `RSK-05` | **Scope Creep vs. 76-Hour Deadline (Dec 26, 11:59 PM IST)**                 |    Schedule    | 4×5 = **20** | Ship mandatory vertical slice (M1-M6 + G1 + G3) first in a lean 2-deployable layout (apps/web + unified API/MCP server) with consolidated tabbed screens; add Bonus features (B1/B2/B4) only after M6 passes. | Release candidate deployed and smoke-tested by 9:00 PM IST Dec 26.                    |
| `RSK-06` | **Zero-Match City × Cuisine Gaps & Non-Existent Restaurant Hallucination**  | Agent Quality  | 4×4 = **16** | Structured empty-result tool metadata + strict agent rule forbidding fabricated names or silent substitution without user disclosure.                                                                         | Intents #5, #6, #15, #20, #29, #34 verified in eval suite.                            |
| `RSK-07` | **Missing Coordinates in /api/eval/token Payloads**                         |  Commerce API  | 4×4 = **16** | Deterministic city-centroid lookup table computed directly from dataset/raw/restaurants.json for all 6 cities.                                                                                                | Intent #1 Bengaluru ETA filter returns verified 5 matching dishes at 25 km/h.         |
| `RSK-08` | **Duplicate Dish Names (882 Rows) & Undocumented Spice Level 0 (430 Rows)** | Data Integrity | 4×3 = **12** | Accept spice_level 0..5 in Prisma/Zod; key every cart, swap, and checkout operation strictly on dish.id (D0001-D3000).                                                                                        | scripts/audit_dataset.py + EXTRA-14 unit test.                                        |
| `RSK-09` | **High-Value (>₹2,000) Order Bypass vs. Default Budget Confusion**          |   Guardrails   | 3×4 = **12** | Treat defaultBudget as search/warning guidance; enforce mandatory second confirmation flag in backend code strictly when total > ₹2,000.                                                                      | Intent #5 + high-value checkout test (10× D0079 = ₹2,860).                            |
| `RSK-10` | **LLM Tool-Calling Variance, Rate Limits & Eval Cost**                      | AI Reliability | 3×4 = **12** | Use fast low-cost tool-calling model (Gemini 2.5 Flash / Groq fallback) with retry/backoff, deterministic low temperature (0.1), and strict system prompt rules.                                              | M6 eval runner completes >=25 (target 40) intents cleanly with logged latency & cost. |
| `RSK-11` | **In-Memory Order Simulator Resetting on Deploy / Sleep**                   |  Reliability   | 3×3 = **9**  | Derive live order stage deterministically from (now - placedAt) unless CANCELLED, persisting transitions to OrderStatusHistory.                                                                               | Order status advances accurately after simulated server restart.                      |
| `RSK-12` | **Walkthrough Readiness (Single 15-20 Min On-Camera Attempt)**              |   Evaluation   | 2×5 = **10** | Commit incrementally after every step, save genuine Run 1 vs. Run 2 eval reports, and rehearse concrete file-backed walkthrough answers.                                                                      | Clean multi-commit Git history + Run 1 vs. Run 2 diff archived in repo.               |

---

## 8. Phase 01 Sign-Off

Phase 01 (**Steps 1.1 -> 1.4**) is complete and validated programmatically across all four contract checkers (`audit_dataset.py`, `validate_personas.py`, `validate_journeys.py`, `validate_prd.py`). All downstream development in **Phase 02 (Architecture & Monorepo Foundation)** through **Phase 12 (Deployment & Submission)** traces directly back to this PRD and its companion JSON contracts.
