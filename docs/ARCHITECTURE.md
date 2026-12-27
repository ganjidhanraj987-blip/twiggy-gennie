# Twiggy Genie — System Architecture (`ARCHITECTURE.md`)

**Status:** Final Architecture Reference (Phases 01–12 Complete)  
**ADRs:** [`docs/ADR-001-technology-stack.md`](ADR-001-technology-stack.md)  
**PRD:** [`docs/PRD.md`](PRD.md) · **API Spec:** [`docs/API.md`](API.md) · **MCP Spec:** [`docs/MCP.md`](MCP.md) · **Security:** [`docs/SECURITY.md`](SECURITY.md)

---

## 1. Six-System Architecture & Single Source of Truth

Twiggy Genie is structured into **six cleanly separated systems** sharing one authoritative business-logic and trust spine so **Genie Web** and **External MCP Clients** (Claude Desktop, Cursor, ChatGPT, Gemini, MCP Inspector) execute identical backend rules:

```text
  Consumer Web (Next.js 15 on Vercel)          External AI Assistants (Claude / Cursor / Eval)
                 │                                                    │
       HTTP-Only Session Cookie                              Bearer HS256 JWT Only
                 ▼                                                    ▼
   ┌───────────────────────────────────────────────────────────────────────────────────┐
   │       PERSISTENT NODE HOST (Fastify v5 · Dockerfile.api · Railway / Render)       │
   │  ┌──────────────────────────────┐        ┌─────────────────────────────────────┐  │
   │  │  REST + SSE API (/api/*)     │        │  Streamable HTTP MCP (/mcp)         │  │
   │  │  79 OpenAPI 3.1 Operations   │        │  Official MCP SDK · 8 Typed Tools   │  │
   │  └──────────────┬───────────────┘        └──────────────────┬──────────────────┘  │
   │                 └────────────────────┬──────────────────────┘                     │
   │                                      ▼                                            │
   │         Shared Application Spine: @twiggy/agent + @twiggy/policy-engine           │
   │                                      │                                            │
   │                                      ▼                                            │
   │         Shared Commerce Engine (@twiggy/commerce): Discovery · Menu · ETA ·       │
   │         Serializable Cart · Confirmations · Orders · Lifecycle Sim · Group Cart   │
   └──────────────────────────────────────┬────────────────────────────────────────────┘
                                          ▼
          Neon / Supabase PostgreSQL 16 (18 Core Prisma Tables + Group DDL · TLS)
```

|  #   | System                        | Package(s)                                  | Core Responsibility                                                                                                                                                                                             |
| :--: | :---------------------------- | :------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `01` | **Consumer Application**      | `apps/web`                                  | Design system, 29 reusable components, 8-area / 41-screen App Router UI, signature 3-panel Genie Workspace, Voice STT/TTS & Group Ordering UI                                                                   |
| `02` | **Commerce Engine**           | `packages/commerce`, `apps/api`             | Restaurant discovery, 9-category menus, Haversine ETA, Serializable carts, atomic confirmation-gated orders, deterministic 5-stage lifecycle simulator & group carts                                            |
| `03` | **AI Agent**                  | `packages/agent`                            | Multi-provider Vercel AI SDK integration, 7-component orchestrator, structured intent extraction, 7-pattern multi-turn context, 1-question clarification, Hinglish/Hindi normalizer, voice & usual-order memory |
| `04` | **MCP Infrastructure**        | `apps/mcp-server`                           | Official Streamable HTTP `/mcp` endpoint, stateless per-request user-bound `McpServer`, 8 typed tools, 8×9 formal JSON Schema contracts & standalone test client                                                |
| `05` | **Trust & Policy Engine**     | `packages/policy-engine`, `packages/shared` | Deterministic dietary (`Veg ≠ Jain`), fail-closed allergen, 3-concept budget & `>₹2,000`, prompt-injection sanitization, zero-TOCTOU confirmations & 10-control production config guard                         |
| `06` | **Evaluation Infrastructure** | `packages/evaluation`, `tests/`             | 7-module evaluation harness (`runner`, `fixtures`, `adapters`, `assertions`, `metrics`, `reports`, `scenarios`), `40/40` official intents, `15/15` adversarial traps, 8-field failure analysis & Playwright E2E |

---

## 2. Monorepo Layout (`pnpm` Workspaces + Turborepo)

```text
twiggy-genie/
├── apps/
│   ├── web/                (@twiggy/web — Next.js 15, Tailwind v3.4, Lucide, AI SDK v4, Vercel)
│   ├── api/                (@twiggy/api — Fastify v5 REST + SSE + unified /mcp persistent Node host)
│   └── mcp-server/         (@twiggy/mcp-server — Official MCP SDK Streamable HTTP /mcp)
├── packages/
│   ├── contracts/          (@twiggy/contracts — Zod v3.24 schemas, constants, OpenAPI catalog, SDK)
│   ├── shared/             (@twiggy/shared — AppError, Haversine ETA, Pino logger, deployment & prod config)
│   ├── database/           (@twiggy/database — 18-table Prisma v6 schema, 9-stage ETL, SQL indexes & seeder)
│   ├── policy-engine/      (@twiggy/policy-engine — Diet, allergens, budget, >₹2,000, injection sanitizer)
│   ├── commerce/           (@twiggy/commerce — Discovery, Menu, ETA, Cart, Orders, Live SSE Bus, Group Orders)
│   ├── agent/              (@twiggy/agent — 7-component Genie orchestrator, Hinglish, Voice, Usual-Order Memory)
│   └── evaluation/         (@twiggy/evaluation — 7-module evaluation harness & committed JSON/MD reports)
├── dataset/
│   ├── raw/                (Untouched competition dataset: 120 restaurants, 3,000 dishes, 40 intents)
│   └── processed/          (Normalized JSON outputs, inspection & import reports)
├── contracts/              (Machine-readable phase/step architectural contracts)
├── docs/                   (PRD, ARCHITECTURE, ADR-001, API, MCP, SECURITY, EVALUATION, OpenAPI 3.1)
├── tests/                  (Unit, Integration, Adversarial Security & Playwright E2E suites)
└── scripts/                (Validators, dataset ETL, secret scanner, backup/restore & deploy verifier)
```

---

## 3. Key Architecture Decisions (ADRs)

Full decision rationales live in [`docs/ADR-001-technology-stack.md`](ADR-001-technology-stack.md).

|     ADR     | Decision                                                     | Key Engineering Rationale                                                                                                                                    |
| :---------: | :----------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ADR-001** | **Next.js 15 + Fastify 5 + PostgreSQL 16 + Prisma 6**        | Strict TypeScript end-to-end across web, REST, SSE & MCP with zero schema drift via `@twiggy/contracts`                                                      |
| **ADR-002** | **Single Backend Trust Spine (`@twiggy/policy-engine`)**     | LLM prompts and untrusted catalog text can never weaken dietary, allergen, budget, or checkout policies                                                      |
| **ADR-003** | **Backend-Owned Expiring Single-Use `confirmationId`**       | Prevents LLM hallucinated checkout approval; bound to `(userId, cartVersion, SHA-256 cartHash, total, 300s TTL)` inside Serializable PostgreSQL transactions |
| **ADR-004** | **Deterministic Haversine ETA (`Prep + Travel`)**            | Powers both API filters and displayed ETAs from one formula (`24–25 km/h` configurable speed)                                                                |
| **ADR-005** | **Dual-Channel Auth Isolation**                              | Browser users authenticate via HTTP-only `twiggy_session` cookies; `/mcp` and `POST /api/eval/token` accept HS256 Bearer JWTs only                           |
| **ADR-006** | **One Orchestrated 7-Component Genie Agent**                 | Avoids multi-agent latency/fragility while keeping clean separation of Intent, Constraints, Discovery, Ranking, Cart, Confirmation & Tracking                |
| **ADR-007** | **Persistent Node Host for `/mcp` & SSE (Never Serverless)** | Guarantees reliable long-lived Streamable HTTP `/mcp` and SSE connections (`keepAliveTimeout=65s`, `requestTimeout=0`) alongside Vercel frontend             |

---

## 4. Genie 7-Component Orchestrated Agent Architecture

Implemented inside `packages/agent/src/orchestrator/` sharing the exact `@twiggy/commerce` + `@twiggy/policy-engine` spine as Remote MCP:

1. `interpretUserIntent()` — Classifies intent, detects ambiguity & explicit approval signals (`ASK_CLARIFICATION`, `ACT_WITH_TOOLS`, `REQUIRE_EXPLICIT_APPROVAL`, `REQUIRE_HIGH_VALUE_APPROVAL`).
2. `extractOrderConstraints()` — Normalizes English/Hindi/Hinglish via `normalizeMultilingualFoodQuery()` and merges saved profile + utterance constraints monotonically (`resolveEffectiveDiet`, `resolveEffectiveAllergens`, `computeMaxSubtotalForBudget`).
3. `orchestrateDiscovery()` — Runs `discoverRestaurants()` with safe primary-token & soft-filter fallback (never relaxing diet, allergens, budget, or open status).
4. `planRecommendations()` — Deterministically scores valid dishes (rating, all-inclusive budget fit, ETA, spice, Jain certification, bounded opt-in preference boost).
5. `orchestrateCartAction()` — Executes policy-validated cart additions, quantity updates, removals (`quantity=0`), and views.
6. `coordinateConfirmation()` — Generates 10-point `OrderApprovalPacket` via `previewOrder()` and gates `placeOrder()` behind explicit approval + renewed `>₹2,000` lock.
7. `assistOrderTracking()` — Reports 5-stage deterministic order progress (`track_order`) and enforces `PLACED`/`ACCEPTED` cancellation (`cancel_order`).

---

## 5. How Genie Decides Whether to Ask or Act (Walkthrough Q2 Preview)

`packages/agent/src/orchestrator/clarificationEngine.ts` (`evaluateClarificationNeed()`) runs a deterministic 4-stage gate before invoking any mutating tool:

1. **Extract Intent & Constraints:** Monotonically merges the current message with the saved safety profile and multi-turn `GenieConversationState`.
2. **Detect Missing Necessary Decisions:** Triggers `ASK_CLARIFICATION` with **at most 1 focused question** (`questionCount <= 1`) strictly for 6 concrete triggers: `MISSING_ORDER_ID`, `MISSING_CART_REFERENCE`, `DIETARY_JAIN_VS_VEG_AMBIGUITY` (_"Would you prefer a Jain meal or a regular vegetarian meal?"_), `UNDERSPECIFIED_REQUEST`, `RESTAURANT_SWITCH_CONFLICT`, or `DISH_SAFETY_ALTERNATIVE_CHOICE`.
3. **Avoid Unnecessary Questions:** Whenever sufficient constraints exist, Genie acts immediately via `@twiggy/commerce` without asking redundant follow-ups.
4. **Zero Mutating Calls When Asking:** On `ASK_CLARIFICATION`, `runGenieTurn()` exits cleanly with `0` cart/order tool calls and renders 1-click quick-reply chips (`ClarificationPromptCard.tsx`).

---

## 6. Real-Time SSE & Production Deployment Architecture

- **Live Order Tracking (`packages/commerce/src/liveOrderEventBus.ts`):** Strictly user-scoped pub/sub event bus fanning real order transitions out to `/orders/[id]`, `/genie`, `/orders`, and the global `NotificationBell` over `GET /api/orders/stream` and `GET /api/orders/:id/stream`.
- **Deployment Topology (`packages/shared/src/deployment.ts`):** Next.js 15 on Vercel (`apps/web/vercel.json`) communicating over HTTPS with Fastify Commerce API + `/mcp` on a persistent non-root Node 22 Docker host (`Dockerfile.api`, `railway.json`, `render.yaml`) backed by TLS Neon/Supabase PostgreSQL 16 (`GET /api/ready` readiness probe).
