# Step 2.1 — Technology Selection & Architecture Lock

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 02 (Architecture & Project Foundation) → Step 2.1  
**Inputs:** `docs/PRD.md`, `contracts/api.requirements.json`, `contracts/prd.spec.json`  
**Machine-Readable Lock:** `contracts/tech-stack.lock.json`  
**Decision Records:** `docs/ADR-001-technology-stack.md`  
**Visual Architecture:** `docs/assets/tech_stack_architecture.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Lock every technology layer, exact compatible semver range, runtime engine (`Node >=20.18 <23`, `pnpm ^9.15`, `TypeScript ^5.7`), and deployment topology before scaffolding the monorepo in Step 2.2. Every selection satisfies:

- All **14 stack layers** from the Master Roadmap,
- Persistent Node hosting for `/mcp` Streamable HTTP and SSE (explicitly avoiding short-lived serverless functions for MCP),
- Full compatibility with Windows local dev (8 GB RAM) and Linux production containers staying live through **January 31, 2027**.

---

## 2. Locked Technology Matrix (Element 2)

| Layer                   | Locked Technology                                                                                     | Exact Semver Targets                                                                                                       |      PRD Reqs Served       |
| :---------------------- | :---------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------- | :------------------------: |
| **Frontend**            | Next.js 15 (App Router) + React 19 + TypeScript                                                       | `next@^15.1.6, react@^19.0.0, react-dom@^19.0.0`                                                                           | M1, M4, G1, G3, B1, B2, B4 |
| **Styling**             | Tailwind CSS v3.4 + CSS Variables (Forest/Mint/Cream/Charcoal/Coral tokens)                           | `tailwindcss@^3.4.17, postcss@^8.4.49, autoprefixer@^10.4.20, clsx@^2.1.1, tailwind-merge@^2.6.0`                          |           M4, G1           |
| **UI Components**       | shadcn/ui (Radix UI primitives + CVA)                                                                 | `class-variance-authority@^0.7.1, @radix-ui/react-dialog@^1.1.4, @radix-ui/react-tabs@^1.1.2, @radix-ui/react-slot@^1.1.1` |       M1, M4, G1, G3       |
| **Icons**               | Lucide React                                                                                          | `lucide-react@^0.469.0`                                                                                                    |             M4             |
| **Backend**             | Node.js + Fastify v5 + TypeScript                                                                     | `fastify@^5.2.0, @fastify/cors@^10.0.1, @fastify/cookie@^11.0.2, @fastify/helmet@^12.0.1, @fastify/rate-limit@^10.2.0`     |     M1, M2, M3, M5, G3     |
| **Database**            | PostgreSQL 16 (Neon Managed Postgres)                                                                 | `pg@^8.13.1`                                                                                                               |   M1, M2, M3, M5, M6, G2   |
| **ORM**                 | Prisma ORM v6                                                                                         | `prisma@^6.1.0, @prisma/client@^6.1.0`                                                                                     |         M1, M2, M5         |
| **AI & Agent**          | Vercel AI SDK v4 + Gemini 2.5 Flash (primary) + Groq/OpenRouter (fallback)                            | `ai@^4.3.0, @ai-sdk/google@^1.2.0, @ai-sdk/openai@^1.3.0, @ai-sdk/react@^1.2.0`                                            |     M4, M6, G1, G2, B2     |
| **MCP**                 | Official MCP TypeScript SDK (@modelcontextprotocol/sdk) — Streamable HTTP                             | `@modelcontextprotocol/sdk@^1.12.0`                                                                                        |       M3, M4, M5, M6       |
| **Validation**          | Zod v3.24 (Shared Contracts)                                                                          | `zod@^3.24.2`                                                                                                              |       M1, M2, M3, M5       |
| **Auth & Cryptography** | bcryptjs + jsonwebtoken + Node crypto (SHA-256)                                                       | `bcryptjs@^2.4.3, jsonwebtoken@^9.0.2`                                                                                     |         M1, M3, M5         |
| **Realtime**            | Server-Sent Events (SSE) over Fastify raw response                                                    | `Native / Managed`                                                                                                         |             G3             |
| **Testing & Quality**   | Vitest + Fastify inject() + Playwright + MCP Inspector + ESLint/Prettier                              | `vitest@^2.1.8, @playwright/test@^1.49.0, tsx@^4.19.2, eslint@^9.17.0, prettier@^3.4.2`                                    |       M2, M3, M5, M6       |
| **Deployment**          | Vercel (apps/web) + Persistent Node Host (Railway / Render / Fly.io for API + /mcp) + Neon PostgreSQL | `Native / Managed`                                                                                                         |   M1, M2, M3, M4, M5, M6   |

---

## 3. File & Folder Structure Added in Step 2.1 (Element 3)

- `contracts/tech-stack.lock.json` — Machine-readable 14-layer stack lock, compatibility guards, workspace topology, env inventory, and ADR index
- `docs/ADR-001-technology-stack.md` — Seven formal Architecture Decision Records (`ADR-001`–`ADR-007`)
- `docs/step-2.1-technology-selection.md` — 10-element Step 2.1 engineering specification
- `docs/assets/tech_stack_architecture.png` — Production deployment topology + acyclic `pnpm` workspace dependency graph
- `scripts/validate_tech_stack.py` — Automated validator checking all 14 layers, PRD coverage, MCP hosting constraint, and compatibility guards

---

## 4. Key Implementation Patterns Locked Ahead of Step 2.2 (Element 4)

### Fastify v5 + Official MCP SDK (`StreamableHTTPServerTransport`) Bridge

Because `@modelcontextprotocol/sdk`'s `StreamableHTTPServerTransport.handleRequest()` operates directly on Node's `IncomingMessage` and `ServerResponse`, mounting `/mcp` inside Fastify v5 uses `reply.hijack()`:

```ts
// Blueprint for Phase 07 (apps/mcp-server/src/registerMcpRoute.ts)
fastify.all("/mcp", { preHandler: bearerAuthMiddleware }, async (request, reply) => {
  reply.hijack(); // Prevent Fastify from writing headers after MCP transport responds
  const server = createUserScopedMcpServer(request.authUser); // Stateless per-request isolation
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  await server.connect(transport);
  await transport.handleRequest(request.raw, reply.raw, request.body);
});
```

### Fastify v5 + SSE Live Order Tracking Bridge (`G3`)

`GET /api/orders/:id/stream` similarly uses `reply.hijack()`, writes `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive`, pushes live timestamp-derived transitions (`PLACED -> DELIVERED`), and emits `: keepalive\n\n` heartbeats every 15s.

---

## 5. Database & Hosting Decisions Locked (Element 5)

- **PostgreSQL 16 (Neon)** with **Prisma v6** (`DATABASE_URL` pooled connection for runtime + `DIRECT_URL` direct connection for `prisma migrate`).
- Exact schema models from Phase 01 PRD will be authored in `packages/database/prisma/schema.prisma` during Phase 02/03 without altering dataset IDs (`R001`–`R120`, `D0001`–`D3000`).

---

## 6. API, MCP & Environment Variable Inventory (Element 6)

All 21 REST/SSE endpoints (`API-01`–`API-21`) and 8 MCP tools map cleanly to Fastify route modules and `@modelcontextprotocol/sdk` handlers. Locked environment variable groups (never committed to Git):

- **Database:** `DATABASE_URL`, `DIRECT_URL`
- **Auth:** `JWT_SECRET`, `COOKIE_SECRET`, `JWT_EXPIRES_IN`
- **AI:** `LLM_PROVIDER`, `GOOGLE_GENERATIVE_AI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `LLM_MODEL`
- **Server:** `NODE_ENV`, `PORT`, `HOST`, `CORS_ORIGIN`, `PUBLIC_API_URL`, `PUBLIC_MCP_URL`, `DELIVERY_SPEED_KMH`
- **Web:** `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_MCP_URL`, `INTERNAL_API_URL`
- **Evals:** `EVAL_TARGET_API_URL`, `EVAL_TARGET_MCP_URL`, `EVAL_CONCURRENCY`

---

## 7. Frontend Design System Tooling Locked (Element 7)

- **Next.js 15 App Router** + **Tailwind CSS v3.4** + **shadcn/ui** + **Lucide React** + **Geist / Inter** fonts with `tabular-nums` for prices, ETAs, and evaluation metrics.
- Forest (`#0F766E`), Fresh (`#10B981`), Mint (`#CCFBF1`), Cream (`#FAF9F6`), Charcoal (`#0F172A`), Citrus (`#F59E0B`), and Coral (`#EF4444`) CSS tokens will be configured inside `apps/web` in Step 2.2/Phase 09.

---

## 8. Compatibility Guards & Edge-Case Mitigations (Element 8)

|  Guard ID   | Rule                                                                                                                                   | Engineering Reason                                                                                                                         |
| :---------: | :------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| `COMPAT-01` | Pin Zod to ^3.24.2 (do NOT upgrade to Zod v4 mid-sprint)                                                                               | @modelcontextprotocol/sdk and Vercel AI SDK v4 schema converters rely on Zod v3 internals.                                                 |
| `COMPAT-02` | Use bcryptjs (pure JS) instead of native node-bcrypt                                                                                   | Eliminates node-gyp / Visual Studio C++ Build Tools failures on Windows development machines.                                              |
| `COMPAT-03` | Use Fastify reply.hijack() when handing /mcp and SSE /api/orders/:id/stream to raw Node ServerResponse                                 | Prevents Fastify from attempting double-send headers after StreamableHTTPServerTransport or SSE writes to res.raw.                         |
| `COMPAT-04` | Run unified Fastify server mounting both /api/* and /mcp in local dev & production (while keeping apps/mcp-server runnable standalone) | Cuts memory usage on 8 GB RAM Windows dev laptops, eliminates duplicate DB pools, and guarantees one single PolicyEngine + Commerce spine. |

---

## 9. Testing Commands & Acceptance Criteria (Element 9)

```bash
python scripts/audit_dataset.py
python scripts/validate_personas.py
python scripts/validate_journeys.py
python scripts/validate_prd.py
python scripts/validate_tech_stack.py
```

**Acceptance Criteria (All Verified):**

- All 14 technology layers from Step 2.1 locked with exact semver ranges in `contracts/tech-stack.lock.json`.
- `allow_serverless_for_mcp === false` explicitly enforced in contract and ADR-007.
- Zod pinned to `^3.24.2` and `bcryptjs` selected for Windows/Linux parity.
- All 7 ADRs documented in `docs/ADR-001-technology-stack.md` and validated programmatically.

---

## 10. Documentation & Next-Step Dependencies (Element 10)

- **Updated:** `README.md`, `STEP_MANIFEST.json`, `docs/ADR-001-technology-stack.md`, `docs/step-2.1-technology-selection.md`, `contracts/tech-stack.lock.json`.
- **Next Step (Step 2.2 — Monorepo Setup):** Scaffold the complete runnable `pnpm` workspace (`apps/web`, `apps/api`, `apps/mcp-server`, `packages/database`, `packages/contracts`, `packages/shared`, `packages/policy-engine`, `packages/commerce`, `packages/agent`, `packages/evaluation`, `tests/`, root `package.json`, `pnpm-workspace.yaml`, and `tsconfig.base.json`) implementing this exact technology lock.
