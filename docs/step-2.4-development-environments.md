# Step 2.4 — Development Environments (Phase 02 Sign-Off)

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 02 (Architecture & Project Foundation) → Step 2.4 (Final Step of Phase 02)  
**Machine-Readable Contract:** `contracts/environments.contract.json`

---

## 1. Objective & Detailed Requirements (Element 1)

Establish strict separation across **three environments**—**Local Development**, **Staging / Testing**, and **Production**—ensuring every environment uses distinct database targets, signing secrets, LLM API keys, CORS origins, and public API/MCP URLs, with zero real secrets ever committed to Git.

| Environment              |     `APP_ENV`      | Templates                                                                    | Database Isolation                                                                         | Hosting Target                                                       |
| :----------------------- | :----------------: | :--------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :------------------------------------------------------------------- |
| **1. Local Development** |   `development`    | `.env.development.example`, `apps/web/.env.development.example`              | Local PostgreSQL 16 (`twiggy_dev` via `docker-compose.yml`) or Neon `dev` branch           | Localhost (`:3000` / `:4000`)                                        |
| **2. Staging / Testing** | `staging` / `test` | `.env.staging.example`, `.env.test.example`, `apps/web/.env.staging.example` | Dedicated Neon `staging` branch (`sslmode=require`) + isolated `twiggy_test` DB            | Vercel Preview + Staging Persistent Node Host                        |
| **3. Production**        |    `production`    | `.env.production.example`, `apps/web/.env.production.example`                | Dedicated Neon `prod` branch (`twiggy_prod`, `sslmode=require`, live through Jan 31, 2027) | Vercel Production + Persistent Node Host (Railway / Render / Fly.io) |

## 2. Technical Architecture (Element 2)

- **Precedence-safe Loader (`packages/shared/src/envLoader.ts`):** Loads `.env.<profile>.local → .env.<profile> → .env.local → .env` without ever overwriting OS/cloud secret-manager variables injected by Railway, Render, Fly.io, or Vercel.
- **Fail-Fast Validator (`packages/shared/src/env.ts`):** Enforces environment-specific security invariants before the Fastify server binds a port.

## 3. File & Folder Structure Added/Updated in Step 2.4 (Element 3)

- Root env templates: `.env.development.example`, `.env.test.example`, `.env.staging.example`, `.env.production.example`
- Web env templates: `apps/web/.env.development.example`, `apps/web/.env.staging.example`, `apps/web/.env.production.example`
- Local DB stack: `docker-compose.yml`, `scripts/db/init-local-dbs.sql`
- Bootstrap & validation: `scripts/bootstrap-env.mjs`, `scripts/validate_environments.py`, `contracts/environments.contract.json`
- Shared env modules: upgraded `packages/shared/src/env.ts`, new `packages/shared/src/envLoader.ts`
- Unit tests & docs: `tests/unit/environments.test.ts`, `docs/step-2.4-development-environments.md`, updated `.gitignore`, `package.json`, `.github/workflows/ci.yml`, `README.md`

## 4. Complete Implementation Summary (Element 4)

All 7 environment template files, optional local Postgres 16 compose + dual-DB init (`twiggy_dev` + `twiggy_test`), safe `pnpm env:init` bootstrapper, fail-fast Zod environment guards, 4 new Vitest environment-isolation tests, and automated Python credential-separation checker are implemented and verified.

## 5. Database Configuration Separation (Element 5)

- `twiggy_dev`: Local development data (Docker Postgres 16 or Neon `dev` branch).
- `twiggy_test`: Ephemeral clean database for Vitest/security tests (auto-created by `scripts/db/init-local-dbs.sql`).
- `twiggy_staging`: Dedicated Neon staging branch with mandatory `sslmode=require`.
- `twiggy_prod`: Dedicated Neon production branch with mandatory `sslmode=require`, never reachable from staging/test configs.

## 6. API & MCP Environment Wiring (Element 6)

- `PUBLIC_API_URL` and `PUBLIC_MCP_URL` separate endpoints across Local (`http://localhost:4000`), Staging (`https://twiggy-api-staging...`), and Production (`https://twiggy-api...`).
- `EVAL_TARGET_API_URL` and `EVAL_TARGET_MCP_URL` allow running `pnpm eval:run` cleanly against Local, Staging, or Production without modifying source code.

## 7. Frontend Environment Wiring (Element 7)

`apps/web` consumes only `NEXT_PUBLIC_APP_ENV`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_MCP_URL` (client-safe) and `INTERNAL_API_URL` (server-side only), keeping `JWT_SECRET`, `DATABASE_URL`, and LLM API keys strictly on the backend.

## 8. Security & Credential Isolation Edge Cases (Element 8)

- `.gitignore` denies `.env` and `.env.*` by default and allowlists ONLY `*.example` templates.
- `parseServerEnv()` fails fast if staging/production uses:
  - placeholder secrets (`dev-`, `change-me`, `replace_with`),
  - secrets shorter than 32 chars,
  - identical `JWT_SECRET` and `COOKIE_SECRET`,
  - non-TLS `DATABASE_URL` (missing `sslmode=require`) or `localhost`,
  - plain `http://` on `PUBLIC_API_URL` / `PUBLIC_MCP_URL`,
  - cross-environment DB names (e.g., staging pointing to `twiggy_prod` or production pointing to `twiggy_dev`).

## 9. Testing Commands & Acceptance Criteria (Element 9)

```powershell
# Verify all 8 Phase 01 + Phase 02 automated validators
python scripts/audit_dataset.py
python scripts/validate_personas.py
python scripts/validate_journeys.py
python scripts/validate_prd.py
python scripts/validate_tech_stack.py
python scripts/validate_monorepo.py
python scripts/validate_engineering_standards.py
python scripts/validate_environments.py

# Bootstrap local env files safely & verify TypeScript workspace + unit tests
pnpm env:init
pnpm install
pnpm ci:check
```

## 10. Documentation & Next-Step Dependencies (Element 10)

- **Phase 02 Complete!** (Running strict-mode monorepo with frontend, backend, MCP server, 7 shared packages, CI, engineering standards, and 3 isolated environments.)
- **Next Phase / Step (Phase 03 → Step 3.1 — Dataset Inspection & Phase 03 Data Pipeline):** Begin Phase 03 by running formal dataset schema inspection + normalization pipeline into `dataset/processed/` and expanding `packages/database` for full Prisma seeding of all 120 restaurants and 3,000 dishes.
