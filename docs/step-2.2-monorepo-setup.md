# Step 2.2 — Monorepo Setup (`pnpm` Workspaces + Turborepo)

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 02 (Architecture & Project Foundation) → Step 2.2  
**Inputs:** `contracts/tech-stack.lock.json`, `docs/ADR-001-technology-stack.md`, `docs/PRD.md`

---

## 1. Objective & Detailed Requirements (Element 1)

Scaffold the complete, acyclic, strict-mode TypeScript monorepo matching the roadmap directory structure (`apps/web`, `apps/api`, `apps/mcp-server`, all 7 `packages/*`, `dataset/raw` & `dataset/processed`, `docs/*`, `tests/`, `scripts/`), locked 1:1 to every semver pin from Step 2.1 (`contracts/tech-stack.lock.json`).

## 2. Technical Architecture (Element 2)

- **Workspace manager:** `pnpm@9.15.4` + `turbo@^2.3.3` with strict TypeScript (`tsconfig.base.json`).
- **Acyclic dependency graph:**
  - Leaf layer: `@twiggy/contracts` → `@twiggy/shared`
  - Foundation layer: `@twiggy/database`, `@twiggy/policy-engine`
  - Domain layer: `@twiggy/commerce`
  - Orchestration & eval layer: `@twiggy/agent`, `@twiggy/evaluation`
  - Entrypoints: `@twiggy/mcp-server`, `@twiggy/api` (mounts `/mcp`), `@twiggy/web`

## 3. File & Folder Structure Added in Step 2.2 (Element 3)

- Root: `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, updated `.gitignore`
- `apps/web/`: Next.js 15 App Router, Tailwind v3.4 with Twiggy design tokens (`Forest`, `Fresh`, `Mint`, `Cream`, `Charcoal`, `Citrus`, `Coral`), `layout.tsx`, `page.tsx`, `utils.ts`
- `apps/api/`: Fastify v5 app with `/api/health`, CORS, cookies, helmet, rate-limit, `x-correlation-id`, central `AppError` handler, and unified `/mcp` mount
- `apps/mcp-server/`: Official MCP SDK `StreamableHTTPServerTransport` bridge via Fastify `reply.hijack()`, all 8 Zod-typed tool registrations, plus standalone `server.ts`
- `packages/contracts/`: All constants, 6 verified city centroids, 4 diets, 7 canonical allergens + alias map, error codes, and Zod v3.24 schemas for REST + all 8 MCP tools
- `packages/shared/`: `AppError`, `haversineKm`, `calculateDeliveryEtaMinutes`, `normalizeAllergens`, and deterministic SHA-256 `computeCartHash`
- `packages/database/`: Prisma v6 schema (`User`, `UserProfile`, `Restaurant`, `Dish`, `Cart`, `CartItem`, `OrderConfirmation`, `Order`, `OrderItem`, `OrderStatusHistory`) + client singleton + seed stub
- `packages/policy-engine/`: Real working deterministic validators (`validateRestaurantAvailability`, `validateDishAvailability`, `validateDietaryCompatibility`, `validateAllergens`, `validateBudget`, `assertDishAllowedForUser`, `sanitizeUntrustedDescription`)
- `packages/commerce/`, `packages/agent/`, `packages/evaluation/`: Typed workspace packages with `deriveSimulatedOrderStatus` and runner/agent scaffolds
- `docs/`: `ARCHITECTURE.md`, `API.md`, `MCP.md`, `SECURITY.md`, `EVALUATION.md`, `step-2.2-monorepo-setup.md`
- `dataset/processed/.gitkeep`, `tests/README.md`, `scripts/validate_monorepo.py`

## 4. Complete Implementation Highlights (Element 4)

Instead of empty placeholder files, Step 2.2 ships real, reusable core code in `@twiggy/contracts`, `@twiggy/shared`, `@twiggy/policy-engine`, `@twiggy/database`, `apps/api`, `apps/mcp-server`, and `apps/web` so Step 2.3 (Engineering Standards) and Phase 03 (Database Seeding) build directly on working modules.

## 5. Database Changes (Element 5)

Initial Prisma v6 schema authored in `packages/database/prisma/schema.prisma` with composite indexes (`[city, isOpen]`, `[city, cuisine]`, `[restaurantId, available]`, `[vegType, jainFriendly]`, `[price]`, `[userId, expiresAt]`, `[userId, placedAt]`) and `@unique` lock on `Order.confirmationId`.

## 6. API & MCP Contracts Wired (Element 6)

- `GET /api/health` operational in `apps/api/src/app.ts`
- `/mcp` Bearer-authenticated route with all 8 Zod-typed tools registered in `apps/mcp-server/src/registerMcpRoute.ts`

## 7. UI & UX Foundation (Element 7)

`apps/web` configures Tailwind v3.4 + CSS custom properties for the Twiggy brand palette, `tabular-nums` utility, `transpilePackages` for `@twiggy/contracts` and `@twiggy/shared`, and a live landing shell rendering `DATASET_CITIES` and `DIET_TYPES` from `@twiggy/contracts`.

## 8. Security & Edge Cases Handled (Element 8)

- `/mcp` rejects missing `Authorization: Bearer` headers with HTTP `401`.
- `packages/policy-engine` already enforces `spice_level` `0..5` compatibility in contracts, `jainFriendly === true` for Jain diets, normalized allergen conflict detection, `> ₹2,000` flag, and all 8 dataset prompt-injection patterns.
- `.gitignore` excludes all `.env*.local` and `.env` secret files.

## 9. Testing Commands & Acceptance Criteria (Element 9)

```bash
# Structural, dependency-DAG, import-consistency & lockfile-pin verification:
python scripts/validate_monorepo.py

# Local Windows PowerShell bootstrap (after extracting zip):
pnpm install
pnpm typecheck
```

**Acceptance Criteria (All Verified):**

- All 3 apps + 7 packages + required docs/dirs present and valid JSON.
- 0 circular workspace dependencies; 0 undeclared `@twiggy/*` imports across all TypeScript files.
- 100% semver alignment with `contracts/tech-stack.lock.json` (`zod@^3.24.2`, `bcryptjs@^2.4.3`, `fastify@^5.2.0`, `next@^15.1.6`, `prisma@^6.1.0`, `@modelcontextprotocol/sdk@^1.12.0`).

## 10. Documentation & Next-Step Dependencies (Element 10)

- **Updated:** `README.md`, `.gitignore`, `STEP_MANIFEST.json`, plus `docs/ARCHITECTURE.md`, `API.md`, `MCP.md`, `SECURITY.md`, `EVALUATION.md`.
- **Next Step (Step 2.3 — Engineering Standards):** Add ESLint 9 flat config, Prettier config, centralized Zod env validator (`packages/shared/src/env.ts`), structured Pino logger setup, GitHub Actions CI workflow (`.github/workflows/ci.yml`), and Vitest workspace configuration with unit tests for `@twiggy/policy-engine` and `@twiggy/shared`.
