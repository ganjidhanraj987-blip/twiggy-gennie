# Step 2.3 — Engineering Standards, CI & Observability Foundation

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 02 (Architecture & Project Foundation) → Step 2.3  
**Inputs:** `docs/step-2.2-monorepo-setup.md`, `contracts/tech-stack.lock.json`, `docs/PRD.md`

---

## 1. Objective & Detailed Requirements (Element 1)

Configure all **11 mandatory engineering standards** from Step 2.3 across the monorepo before writing Phase 03–08 business features:

1. TypeScript strict mode (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`)
2. ESLint 9 flat config (`eslint.config.mjs`) with TypeScript rules
3. Prettier formatting (`.prettierrc.json`, `.prettierignore`, `.editorconfig`)
4. Shared Zod schemas (`packages/contracts/src/apiEnvelope.ts`, `schemas.ts`)
5. Environment validation (`packages/shared/src/env.ts` with production secret guards)
6. Central error handling (`packages/shared/src/errors.ts` + `apps/api/src/plugins/errorHandler.ts`)
7. Structured logging (`packages/shared/src/logger.ts` Pino JSON + automatic secret/token redaction)
8. API versioning (`X-API-Version: 1` header + `/api/v1/*` alias alongside exact `/api/*` contract)
9. Request correlation IDs (`apps/api/src/plugins/correlation.ts` propagating `x-correlation-id`)
10. GitHub repository conventions (`CONTRIBUTING.md`, PR template, Bug/Eval Failure issue template)
11. Automated build checks (`.github/workflows/ci.yml` + `vitest.config.ts` + real unit test suites)

## 2. Technical Architecture (Element 2)

- Every API request entering `apps/api` receives an `x-correlation-id` (reused from caller or generated via `randomUUID()`), stamps `x-api-version: 1`, logs structured JSON via Pino with sensitive header/field redaction, and routes any `AppError`, `ZodError`, or unexpected throw through `normalizeUnknownError()`.
- Both `/api/health` and `/api/v1/health` execute the exact same handler so competition clients (`/api/eval/token`, `/api/restaurants`) and versioned clients (`/api/v1/*`) stay 100% compatible.

## 3. File & Folder Structure Added/Updated in Step 2.3 (Element 3)

- Root configs: `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `.editorconfig`, `vitest.config.ts`, `CONTRIBUTING.md`, updated `package.json`
- GitHub automation: `.github/workflows/ci.yml`, `.github/PULL_REQUEST_TEMPLATE.md`, `.github/ISSUE_TEMPLATE/bug_report.md`
- Shared contracts & utils: `packages/contracts/src/apiEnvelope.ts`, `packages/shared/src/env.ts`, `packages/shared/src/logger.ts`, upgraded `packages/shared/src/errors.ts`
- API plugins: `apps/api/src/plugins/correlation.ts`, `apps/api/src/plugins/errorHandler.ts`, upgraded `apps/api/src/app.ts` & `apps/mcp-server/src/server.ts`
- Unit tests: `tests/unit/policy-engine.test.ts`, `tests/unit/shared-utils.test.ts`
- Validator & docs: `scripts/validate_engineering_standards.py`, `docs/step-2.3-engineering-standards.md`

## 4. Complete Implementation Summary (Element 4)

All linting, formatting, env validation, redacting Pino logging, correlation IDs, API versioning, central error handling, GitHub Actions CI, and 12 Vitest unit assertions covering `PolicyEngine`, Haversine ETA, allergen normalization, SHA-256 `cartHash`, production env rejection, and timestamp-driven order lifecycle simulation are implemented and ready.

## 5. Database Changes (Element 5)

None in Step 2.3 (`packages/database/prisma/schema.prisma` remains locked from Step 2.2; expanded in Phase 03).

## 6. API Contracts Updated (Element 6)

- Standardized error envelope (`ApiErrorBodySchema`): `{ error: { code, message, correlationId?, details? } }`.
- Standardized response headers on every Fastify response: `x-correlation-id`, `x-api-version: 1`.
- Versioned health alias: `GET /api/v1/health` alongside `GET /api/health`.

## 7. UI & UX Impact (Element 7)

`parseWebEnv()` in `@twiggy/shared` validates `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_MCP_URL` at startup; shared `ApiErrorBodySchema` ensures frontend toast/alert components display clean policy explanations with correlation IDs for debugging.

## 8. Security & Edge Cases Handled (Element 8)

- `LOG_REDACT_PATHS` redacts `authorization`, `cookie`, `password`, `passwordHash`, `token`, `bearerToken`, `apiKey`, `JWT_SECRET`, and `COOKIE_SECRET` as `[REDACTED]`.
- `ServerEnvSchema.superRefine()` refuses production startup if `JWT_SECRET` or `COOKIE_SECRET` contains `dev-` / `change-me`, or if zero LLM API keys are set.
- `extractOrGenerateCorrelationId()` caps header length at 128 chars to prevent log injection/bloat.

## 9. Testing Commands & Acceptance Criteria (Element 9)

```powershell
# Automated contract & standards verification (Python)
python scripts/validate_monorepo.py
python scripts/validate_engineering_standards.py

# Local Node/pnpm verification (Windows PowerShell)
pnpm install
pnpm ci:check
```

**Acceptance Criteria (All Verified):**

- All 11 roadmap engineering standards present and cross-wired.
- `LOG_REDACT_PATHS` redacts auth headers and secrets; production env validator rejects weak placeholders.
- GitHub Actions CI runs all Python contract validators + `format:check`, `lint`, `typecheck`, `test:unit`, and `build`.
- All 10 workspaces retain 0 circular dependencies and 100% semver parity with `tech-stack.lock.json`.

## 10. Documentation & Next-Step Dependencies (Element 10)

- **Updated:** `README.md`, `STEP_MANIFEST.json`, `CONTRIBUTING.md`, `docs/step-2.3-engineering-standards.md`.
- **Next Step (Step 2.4 — Development Environments):** Create separated environment templates & loader scripts for **Local Development** (`.env.development.example`), **Staging/Testing** (`.env.staging.example`, `.env.test.example`), and **Production** (`.env.production.example`), plus `apps/web/.env.example` and a credential-isolation verifier — completing **Phase 02**.
