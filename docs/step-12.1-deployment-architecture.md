# Twiggy Genie — Phase 12 · Step 12.1: Deployment Architecture

## Overview

Delivers Twiggy Genie's complete production deployment topology across all **6 required platform services**, ensuring the **Next.js frontend**, **Commerce API**, and **Remote Streamable HTTP MCP server** communicate strictly over production HTTPS URLs backed by managed **Neon / Supabase PostgreSQL** and structured Pino JSON logging.

## Service-to-Target Deployment Matrix

| Service               | Deployment Target                                    | Manifest / Implementation                                                           | Streaming & Health Guarantees                                                                                                                                 |
| :-------------------- | :--------------------------------------------------- | :---------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Next.js Frontend**  | **Vercel** (`bom1`)                                  | `apps/web/vercel.json`, `apps/web/next.config.ts`                                   | Security headers (`nosniff`, `DENY`, `microphone=(self)`), `poweredByHeader: false`, consumes `NEXT_PUBLIC_API_URL` & `NEXT_PUBLIC_MCP_URL`                   |
| **Commerce API**      | **Persistent Node Host** (Railway / Render / Docker) | `Dockerfile.api`, `railway.json`, `render.yaml`, `apps/api/src/server.ts`           | Non-root `node:22-alpine`, `trustProxy: true`, `keepAliveTimeout=65s`, `requestTimeout=0`, graceful `SIGTERM`/`SIGINT`, `/api/health` + `/api/ready` DB probe |
| **MCP Server**        | **Persistent Node Host with Streamable HTTP**        | Mounted unified at `/mcp` (`Dockerfile.api`) + optional standalone `Dockerfile.mcp` | NEVER serverless; long-lived Streamable HTTP + SSE streams, Bearer JWT auth, `/mcp/info` health check                                                         |
| **PostgreSQL**        | **Neon or Supabase** (PostgreSQL 16)                 | `packages/database/prisma/schema.prisma`, `docker-compose.prod.yml`                 | Pooled `DATABASE_URL` + direct `DIRECT_URL` migrations, mandatory `sslmode=require` TLS                                                                       |
| **Evaluation Runner** | **Local / GitHub Actions CI**                        | `scripts/verify-deployment.ts`, `.github/workflows/deploy-verify.yml`               | Runs `pnpm deploy:verify` + `pnpm test:e2e:mcp` directly against live production HTTPS URLs                                                                   |
| **Logs**              | **Structured Application Logging**                   | `packages/shared/src/logger.ts`                                                     | Pino ISO-8601 JSON logs, `x-correlation-id` propagation, automatic redaction of Bearer tokens, cookies, passwords, JWT secrets & LLM API keys                 |

## Production Deployment Topology Diagram

![Step 12.1 Deployment Architecture](assets/step_12_1_deployment_architecture.png)
