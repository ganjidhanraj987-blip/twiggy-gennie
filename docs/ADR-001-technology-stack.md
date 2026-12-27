# Architecture Decision Records — Technology Stack (`ADR-001` to `ADR-007`)

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Phase / Step:** Phase 02 → Step 2.1 (Technology Selection)  
**Date:** December 23, 2026 (IST)  
**Status:** Accepted (Locked for Phases 02–12)

---

## ADR-001: TypeScript Monorepo with `pnpm` Workspaces

- **Decision:** Use a strict TypeScript monorepo managed by `pnpm` workspaces (`apps/web`, `apps/api`, `apps/mcp-server`, plus 7 focused `packages/*`).
- **Why:** Shared Zod v3.24 schemas in `packages/contracts` guarantee zero drift between REST endpoints, MCP tool input/output contracts, PolicyEngine validators, and the Next.js frontend. `pnpm` deduplicates packages cleanly on an 8 GB RAM Windows machine.
- **Rejected Alternative:** Polyglot Python FastAPI + TypeScript Next.js — rejected because it duplicates DTO/validation schemas and slows down sharing the `PolicyEngine` across REST and MCP within a 76-hour deadline.

## ADR-002: Fastify v5 Backend with `reply.hijack()` Bridge for MCP & SSE

- **Decision:** Use **Fastify v5** (`fastify`, `@fastify/cors`, `@fastify/cookie`, `@fastify/helmet`, `@fastify/rate-limit`) for the REST/SSE backend and mount the official MCP TypeScript SDK's `StreamableHTTPServerTransport` via `reply.hijack()` handing `req.raw` and `reply.raw` directly to the transport.
- **Why:** Follows the roadmap specification, ships built-in Pino structured JSON logging with request correlation IDs, supports zero-port integration tests via `fastify.inject()`, and exposes raw Node `IncomingMessage`/`ServerResponse` cleanly for Streamable HTTP MCP and Server-Sent Events (`GET /api/orders/:id/stream`).
- **Critical Implementation Rule:** Always call `reply.hijack()` before `transport.handleRequest(req.raw, reply.raw, req.body)` so Fastify does not attempt to write headers a second time.

## ADR-003: Neon Managed PostgreSQL 16 + Prisma v6 ORM

- **Decision:** Use **PostgreSQL 16 on Neon** with **Prisma v6** (`$transaction()` interactive transactions + native `String[]` for allergens).
- **Why:** Real ACID transactions and row-level locking are mandatory to enforce single-use `confirmationId` consumption (`Order.confirmationId @unique`) under concurrent retries (`EXTRA-15`). Neon provides persistent hosted Postgres that remains live through **January 31, 2027** without local Docker overhead.
- **Rejected Alternative:** SQLite or MongoDB — SQLite loses persistence on container redeploy; MongoDB weakens relational integrity across users, carts, confirmations, and immutable order snapshots.

## ADR-004: Stateless Per-Request Bearer Auth on `/mcp`

- **Decision:** Run `StreamableHTTPServerTransport` in **stateless mode**, instantiating a fresh `McpServer` + transport per authenticated request, with `userId` extracted strictly from `Authorization: Bearer <token>`.
- **Why:** Automated hidden tests (`P5`) spawn concurrent fresh users via `POST /api/eval/token` and hit `/mcp` in parallel. Stateless per-request binding eliminates cross-user session contamination, memory leaks, and sticky-session proxy failures.

## ADR-005: Vercel AI SDK v4 + Gemini 2.5 Flash (with OpenAI-Compatible Fallback)

- **Decision:** Orchestrate Genie using **Vercel AI SDK v4** (`ai`, `@ai-sdk/google`, `@ai-sdk/react`) with **`gemini-2.5-flash`** as the primary tool-calling model and configurable fallback to **Groq / OpenRouter** via `@ai-sdk/openai`. Genie connects to Twiggy's own `/mcp` endpoint using the user's Bearer JWT (never bypassing MCP).
- **Why:** Fast streaming tool calls (`maxSteps`), built-in structured tool-invocation UI states for `G1` (ToolTrace), and low per-token cost enabling multiple full 40-intent evaluation runs (`M6`).

## ADR-006: Zod v3.24 Pinning & Pure-JS `bcryptjs`

- **Decision:** Pin `zod` to `^3.24.2` across the entire workspace and use pure-JS `bcryptjs` (`^2.4.3`) instead of native C++ `bcrypt`.
- **Why:** Prevents peer-dependency breakage between Zod v4 and `@modelcontextprotocol/sdk` / Vercel AI SDK v4, and eliminates `node-gyp` native compilation errors on Windows dev laptops.

## ADR-007: Persistent Node Hosting for API + `/mcp` (No Serverless MCP)

- **Decision:** Deploy `apps/web` to **Vercel**, and deploy a **unified persistent Node process** hosting both `apps/api` (`/api/*`) and `apps/mcp-server` (`/mcp`) on **Railway / Render / Fly.io** (keeping `apps/mcp-server` also runnable standalone via its own entrypoint), backed by Neon PostgreSQL and a 10-minute keep-alive ping to `GET /api/health`.
- **Why:** Directly honors the roadmap warning (_"do not assume a serverless deployment will automatically provide suitable MCP session behavior"_), keeps Streamable HTTP and SSE reliable through **January 31, 2027**, avoids cross-service network hops, and stays light on RAM.
