# Twiggy Genie — Phase 12 · Step 12.2: Production Configuration

## Overview

Hardens all **10 required production configuration controls** across `@twiggy/shared`, `@twiggy/api`, GitHub Actions CI, and managed PostgreSQL backup automation — guaranteeing fail-fast startup validation and zero committed secrets.

## All 10 Production Configuration Controls Verified

|  #   | Control                      | Implementation                                                                            | Production Enforcement                                                                                                                                                       |
| :--: | :--------------------------- | :---------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `01` | **Database Credentials**     | `packages/shared/src/env.ts` + `productionConfig.ts`                                      | Non-localhost PostgreSQL URL with mandatory `sslmode=require`, isolated from dev/test/staging, plus `DIRECT_URL` for migrations & dumps                                      |
| `02` | **AI API Key**               | `packages/shared/src/env.ts` + `logger.ts`                                                | Requires >=1 real non-placeholder LLM key (`GOOGLE_GENERATIVE_AI_API_KEY`, `OPENAI_API_KEY`, `GROQ_API_KEY`, or `OPENROUTER_API_KEY`), redacted in logs                      |
| `03` | **Session Secrets**          | `COOKIE_SECRET` in `productionConfig.ts`                                                  | >=32 high-entropy chars, non-placeholder, strictly distinct from `JWT_SECRET`                                                                                                |
| `04` | **Token Signing Secrets**    | `JWT_SECRET` in `productionConfig.ts`                                                     | >=32 high-entropy chars, non-placeholder, strictly distinct from `COOKIE_SECRET`                                                                                             |
| `05` | **CORS**                     | `resolveCorsOrigins()` in `apps/api/src/app.ts`                                           | Explicit HTTPS-only allowlist, rejects `*` wildcard with `credentials: true`, exposes `x-correlation-id`, `Mcp-Session-Id` & `X-RateLimit-*`                                 |
| `06` | **MCP Authentication**       | `apps/mcp-server/src/auth.ts` + `productionConfig.ts`                                     | HS256 Bearer JWT only (never cookies), persistent HTTPS `/mcp` host validated (never Vercel serverless)                                                                      |
| `07` | **Environment Validation**   | `assertProductionStartupConfig()` in `apps/api/src/server.ts`                             | Fail-fast Zod + topology validation executed before `app.listen()` in production                                                                                             |
| `08` | **Rate Limiting**            | `PRODUCTION_RATE_LIMIT_POLICIES` + `@fastify/rate-limit`                                  | 5 tiers: Global (`200/min`), Auth (`20/min`), Security (`10/min`), Eval Token (`120/min`), MCP (`120/min`) with `X-RateLimit-*` & `Retry-After` headers                      |
| `09` | **Error Logging**            | `apps/api/src/plugins/errorHandler.ts` + `server.ts`                                      | Pino structured JSON logging with redaction, 5xx stack-trace stripping in production, optional `ERROR_ALERT_WEBHOOK_URL`, and `uncaughtException`/`unhandledRejection` hooks |
| `10` | **Database Backup Strategy** | `scripts/db/backup-postgres.sh`, `restore-postgres.sh`, `.github/workflows/db-backup.yml` | Managed 7-day PITR (`15m` RPO / `30m` RTO) + nightly compressed `pg_dump` with SHA-256 checksums, 14-day retention & `--confirm-restore` safety gate                         |

## Zero-Secret-Leak CI Enforcement

`scripts/scan_secrets.py` scans every repository file in CI (`pnpm security:scan-secrets`), blocking real `.env` files, private keys, and provider API keys (`AIza...`, `sk-...`, `gsk_...`, `sk-or-v1-...`, `ghp_...`, `AKIA...`) from ever reaching GitHub.

## Production Configuration & Security Controls Matrix

![Step 12.2 Production Configuration](assets/step_12_2_production_configuration.png)
