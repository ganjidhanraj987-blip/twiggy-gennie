# Twiggy Genie — AI-Native Food Commerce Platform

> **Your food. Your preferences. Your AI.**  
> India AI Open · Round 2 · AI Engineer (Build)  
> **Status:** **FINAL COMPETITION RELEASE READY — ALL 12 PHASES COMPLETE + All 5 Visual & Feature Overhaul Chats Complete (41 Real Food Assets · 79 OpenAPI Ops · 8 MCP Tools · All 4 Bonuses · 55/55 Evals · 68/68 Automated Gates Green · v3 Verified (Zero Syntax Errors · Subpath Browser-Safe Shared Library · 68/68 Gates))**

Twiggy Genie is an end-to-end **AI-native food commerce platform** built on a single backend source of truth. Customers can discover, personalize, validate, approve, and track real meals across **6 Indian cities**, **120 restaurants**, and **3,000 dishes** through either the **Twiggy Genie Web Application** or any MCP-compatible external assistant (**Claude Desktop, Cursor, ChatGPT, Gemini, or MCP Inspector**) over **Streamable HTTP `/mcp`**.

---

## Table of Contents

1. [Core Features & Product Pillars](#core-features--product-pillars)
2. [Quick Local Setup](#quick-local-setup)
3. [Live Demo & Test Token (`POST /api/eval/token`)](#live-demo--test-token-post-apievaltoken)
4. [Actual Verified Evaluation Metrics](#actual-verified-evaluation-metrics)
5. [Production Deployment Topology](#production-deployment-topology)
6. [Complete Documentation Suite](#complete-documentation-suite)
7. [Verification & Test Commands](#verification--test-commands)

---

## Core Features & Product Pillars

| Pillar                                                  | Capabilities Delivered                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| :------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **01. Real Commerce Engine (`@twiggy/commerce`)**       | `120` restaurants & `3,000` normalized dishes across Bengaluru, Hyderabad, Mumbai, Delhi, Pune & Chennai · Deterministic Haversine ETA (`Prep + Travel`) · Serializable carts with SHA-256 `cartHash` · Confirmation-gated atomic orders with immutable price snapshots · 5-stage deterministic Order Lifecycle Simulator (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`) · `79` OpenAPI 3.1.0 endpoints                                                                    |
| **02. Trust & Policy Engine (`@twiggy/policy-engine`)** | Centralized backend enforcement independent of LLM prompts: Strict Dietary rules (`Veg ≠ Jain`, `eggetarian`, `nonveg`) · Fail-closed Allergen protection (`peanuts → peanut`, `875/3,000` empty-allergen honest disclosures) · 3-concept Budget protection + hard `> ₹2,000` renewed confirmation lock · Prompt-injection sanitizer neutralizing all `8` poisoned catalog descriptions · Expiring, user-bound, single-use `confirmationId`                                                  |
| **03. Remote MCP Server (`@twiggy/mcp-server`)**        | Official `@modelcontextprotocol/sdk` **Streamable HTTP** endpoint (`POST/GET/DELETE /mcp`) · HS256 Bearer JWT auth strictly isolated from browser cookies · All **8 typed MCP tools** (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`) · Formal JSON Schema contract discovery (`GET /mcp/contracts`)                                                                                                           |
| **04. Genie AI Agent (`@twiggy/agent`)**                | Multi-provider Vercel AI SDK (`gemini-2.5-flash` primary + OpenAI/Groq/OpenRouter fallbacks) · 7-component orchestrated agent · Structured intent extraction (`40/40`) · 7-pattern multi-turn working memory (_"Make it two"_, _"Remove the starter"_, _"Replace paneer"_, _"Something less spicy"_) · 1-question Clarification Engine · 10-point Order Approval Workflow · Opt-in Preference Memory                                                                                         |
| **05. Premium Frontend & Bonus UX (`@twiggy/web`)**     | Forest/Fresh/Mint/Cream design system (`9/9` WCAG 2.1 AA) · `9`-group / `29`-component library · `8`-area / `41`-screen inventory · Signature **3-panel Genie Workspace** with mobile drawers · Filter Drawer & 8 dataset Cuisine Chips · 7-stage server-verified Checkout · **Bonus:** Live SSE Order Tracking (4 surfaces), _"Your usual order from Meghana's?"_ safe reorder, English/Hindi/Hinglish engine, Web Speech Voice Ordering (same approval gate), Collaborative Group Ordering |
| **06. Evaluation & QA (`@twiggy/evaluation`)**          | Modular 7-directory harness (`runner`, `fixtures`, `adapters`, `assertions`, `metrics`, `reports`, `scenarios`) · `40/40` official intents · `15/15` adversarial traps · 8-field failure analysis (`FA-01..FA-04`) · Playwright 10-flow consumer E2E + independent Remote MCP E2E                                                                                                                                                                                                            |

---

## Quick Local Setup

### Prerequisites

- **Node.js** `>= 20.18 < 23` (Node 22 recommended)
- **pnpm** `9.15.4` (`corepack enable && corepack prepare pnpm@9.15.4 --activate`)
- **Docker** (for local PostgreSQL 16) or a managed Neon / Supabase PostgreSQL 16 database

### 5-Minute Local Boot

```bash
# 1. Install monorepo dependencies
pnpm install

# 2. Bootstrap local .env files from templates (never commits real secrets)
pnpm env:init

# 3. Start local PostgreSQL 16 & push 18-table Prisma schema + performance indexes
pnpm db:up
pnpm db:generate
pnpm db:push
pnpm db:indexes

# 4. Run 9-stage ETL & idempotent dataset seed (120 restaurants, 3,000 dishes, 40 intents)
pnpm data:transform
pnpm db:seed

# 5. Start Next.js Web (:3000) + Fastify Commerce API & Unified Remote MCP (:4000)
pnpm dev
```

| Local Surface                           | URL                                                                                                                          |
| :-------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- |
| **Genie Consumer Web App**              | `http://localhost:3000` (`/genie`, `/restaurants`, `/cart`, `/checkout`, `/orders`, `/group`, `/developer`, `/evaluation`)   |
| **Commerce REST API + OpenAPI**         | `http://localhost:4000/api/health` · `http://localhost:4000/api/ready` · `http://localhost:4000/api/openapi.json`            |
| **Remote Streamable HTTP MCP Endpoint** | `http://localhost:4000/mcp` · Discovery: `http://localhost:4000/mcp/info` · Contracts: `http://localhost:4000/mcp/contracts` |

---

## Live Demo & Test Token (`POST /api/eval/token`)

### 1. Provision an Isolated Evaluation User & MCP Bearer Token

Every call to `POST /api/eval/token` creates a fresh, isolated user profile in PostgreSQL and returns a signed HS256 Bearer JWT accepted directly by `/mcp`:

```bash
curl -s -X POST http://localhost:4000/api/eval/token   -H "Content-Type: application/json"   -d '{
    "diet": "veg",
    "allergens": ["peanuts"],
    "city": "Hyderabad",
    "budget": 500
  }'
```

**Response (`200 OK`):**

```json
{
  "token": "<HS256_BEARER_JWT>"
}
```

### 2. Test Remote MCP Directly (Without Frontend)

```bash
# List all 8 registered MCP tools using the Bearer token
curl -s -X POST http://localhost:4000/mcp   -H "Authorization: Bearer <HS256_BEARER_JWT>"   -H "Content-Type: application/json"   -H "Accept: application/json, text/event-stream"   -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'

# Or run the automated external MCP smoke journey (all 8 tools end-to-end):
pnpm mcp:test-client
```

### 3. Guided Web Demo Flow

1. Open `/register` → create an account → complete the 6-step `/onboarding` dietary & allergen wizard.
2. In `/genie` (3-panel workspace), try: _"Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian."_ or Hinglish _"Kuch teekha paneer dhai sau ke andar aadhe ghante mein, bina moongfali"_.
3. Add a dish from recommendations or `/restaurants`, preview in `/checkout` to inspect the backend `confirmationId` + 5-minute TTL countdown, approve explicitly, and watch real-time SSE updates on `/orders/[id]` and the Header Notification Bell.
4. Explore `/developer` (interactive MCP contracts & client configs) and `/evaluation` (live 40-intent + 15-adversarial + failure analysis dashboard).

---

## Actual Verified Evaluation Metrics

Reproducible reports are committed in `packages/evaluation/reports/` and documented in [`docs/EVALUATION.md`](docs/EVALUATION.md):

| Evaluation Suite                                 |        Passed        | Constraint Violations | Avg Tool Calls | Avg / p95 Latency  | Projected Cost (Gemini 2.5 Flash) |
| :----------------------------------------------- | :------------------: | :-------------------: | :------------: | :----------------: | :-------------------------------: |
| **Official 40 Sample Intents (`INTENT-01..40`)** | **40 / 40 (100.0%)** |         **0**         |    **0.65**    | **1.38 ms / 4 ms** |           **$0.008173**           |
| **Adversarial Security Traps (`EXTRA-01..15`)**  | **15 / 15 (100.0%)** |         **0**         |    **1.00**    | **1.07 ms / 2 ms** |           **$0.000000**           |
| **Failure Analysis & Regressions (`FA-01..04`)** |  **4 / 4 Resolved**  |      **0 Open**       |       —        |         —          |                 —                 |
| **Combined Evaluation Scorecard**                | **55 / 55 (100.0%)** |         **0**         |       —        |         —          |           **$0.008173**           |

---

## Production Deployment Topology

| Service                             | Deployment Target                           | Manifest                                                           | Health Probe                        |
| :---------------------------------- | :------------------------------------------ | :----------------------------------------------------------------- | :---------------------------------- |
| **Next.js Frontend**                | **Vercel** (`bom1`)                         | `apps/web/vercel.json`                                             | `GET /`                             |
| **Commerce API + Unified `/mcp`**   | **Persistent Node Host** (Railway / Render) | `Dockerfile.api`, `railway.json`, `render.yaml`                    | `GET /api/health`, `GET /api/ready` |
| **Standalone MCP (Optional Split)** | **Persistent Node Host (Streamable HTTP)**  | `Dockerfile.mcp`                                                   | `GET /mcp/info`                     |
| **PostgreSQL 16**                   | **Neon or Supabase** (`sslmode=require`)    | `DATABASE_URL` (pool) + `DIRECT_URL` (migrations/backups)          | `SELECT 1` via `/api/ready`         |
| **Nightly Logical Backups**         | **GitHub Actions + `pg_dump` SHA-256**      | `.github/workflows/db-backup.yml`, `scripts/db/backup-postgres.sh` | 7d PITR + 14d dumps                 |
| **Structured Logs & Alerts**        | **Pino JSON Stdout (Secrets Redacted)**     | `packages/shared/src/logger.ts`, `errorHandler.ts`                 | `x-correlation-id`                  |

---

## Complete Documentation Suite

| Document                                                         | Contents                                                                                                                                 |
| :--------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- |
| [`README.md`](README.md)                                         | Setup, features, live demo walkthrough, `POST /api/eval/token` guide & verified metrics                                                  |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)                   | Six-system architecture, monorepo design, ADRs, 7-component Genie agent, SSE & deployment topology                                       |
| [`docs/API.md`](docs/API.md)                                     | Complete Commerce, Policy, Genie, SSE & Group Ordering REST API reference (`79` OpenAPI 3.1.0 operations)                                |
| [`docs/MCP.md`](docs/MCP.md)                                     | Streamable HTTP `/mcp` endpoint, Bearer auth, all `8` tools, formal contracts & Claude/Cursor/Inspector configs                          |
| [`docs/SECURITY.md`](docs/SECURITY.md)                           | Authentication channel separation, 7-layer PolicyEngine guardrails, zero-TOCTOU confirmations & production config controls               |
| [`docs/EVALUATION.md`](docs/EVALUATION.md)                       | Evaluation methodology, `40/40` official intent metrics, `15/15` adversarial traps, `FA-01..FA-04` failure analysis & Playwright/MCP E2E |
| [`docs/EVALUATOR_WALKTHROUGH.md`](docs/EVALUATOR_WALKTHROUGH.md) | Code-grounded answers to all 3 evaluator walkthrough questions, 5-min demo script & 29/29 Master Completion Tracker                      |
| [`docs/IMAGE_ASSETS.md`](docs/IMAGE_ASSETS.md)                   | 41-asset curated food photography library, Unsplash attribution register & `next/image` optimization standards                           |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)                       | Step-by-step production deployment & submission runbook (GitHub -> Neon -> Railway/Render -> Vercel -> `pnpm deploy:verify`)             |
| [`docs/USER_GUIDE.md`](docs/USER_GUIDE.md)                       | Quick-start guide for consumer web ordering, Voice/Hinglish/Group orders & external MCP assistants                                       |
| [`docs/PRD.md`](docs/PRD.md)                                     | Master Product Requirements Document, personas, 10 user journeys & risk register                                                         |

---

## Verification & Test Commands

```bash
# 1. Zero-secret-leak scan + all contract, dataset & architecture validators
python3 scripts/scan_secrets.py
for s in scripts/audit_dataset.py scripts/inspect_dataset.py scripts/validate_*.py; do
  python3 "$s" || exit 1
done

# 2. Typecheck, lint & run all Vitest unit, agent, MCP, evaluation & security suites
pnpm typecheck
pnpm lint
pnpm test:unit
pnpm test:agent
pnpm test:mcp
pnpm test:eval
pnpm test:security

# 3. Re-generate reproducible evaluation & failure-analysis reports
python3 scripts/run_official_intents_eval.py
python3 scripts/run_adversarial_security_eval.py
python3 scripts/generate_failure_analysis_report.py

# 4. Run Playwright E2E suites (consumer 10-flow + independent Remote MCP)
pnpm test:e2e:mock       # Hermetic browser E2E
pnpm test:e2e:consumer   # Full-stack browser E2E
pnpm test:e2e:mcp        # Independent Remote MCP E2E (zero frontend)

# 5. Smoke-verify live production deployment URLs
WEB_URL=https://twiggy-genie.vercel.app API_URL=https://twiggy-api.up.railway.app MCP_URL=https://twiggy-api.up.railway.app/mcp pnpm deploy:verify
```
