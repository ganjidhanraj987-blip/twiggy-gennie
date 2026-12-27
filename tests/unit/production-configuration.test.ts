import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertProductionStartupConfig,
  DATABASE_BACKUP_STRATEGY,
  evaluateProductionReadinessConfig,
  PRODUCTION_RATE_LIMIT_POLICIES,
  resolveCorsOrigins,
} from "@twiggy/shared";

describe("Phase 12 · Step 12.2 — Production Configuration & Secret Hygiene", () => {
  const validProdEnv: Record<string, string> = {
    NODE_ENV: "production",
    APP_ENV: "production",
    PORT: "4000",
    MCP_PORT: "4001",
    HOST: "0.0.0.0",
    LOG_LEVEL: "info",
    DATABASE_URL:
      "postgresql://neondb_owner:Sup3rStr0ngPr0dPw99@ep-prod-pooler.aws.neon.tech/twiggy_prod?sslmode=require",
    DIRECT_URL:
      "postgresql://neondb_owner:Sup3rStr0ngPr0dPw99@ep-prod.aws.neon.tech/twiggy_prod?sslmode=require",
    JWT_SECRET: "a9f8e7d6c5b4a39281706f5e4d3c2b1a0f9e8d7c6b5a4938271605f4e3d2c1b0",
    COOKIE_SECRET: "0b1c2d3e4f5061728394a5b6c7d8e9f0a1b2c3d4e5f60718293a4b5c6d7e8f9a",
    JWT_EXPIRES_IN: "7d",
    CORS_ORIGIN: "https://twiggy-genie.vercel.app",
    PUBLIC_API_URL: "https://twiggy-api.up.railway.app",
    PUBLIC_MCP_URL: "https://twiggy-api.up.railway.app/mcp",
    LLM_PROVIDER: "google",
    LLM_MODEL: "gemini-2.5-flash",
    GOOGLE_GENERATIVE_AI_API_KEY: "prod-gemini-key-verified-not-a-real-secret-0123456789",
    RATE_LIMIT_MAX: "200",
  };

  it("passes all 10 production configuration controls for a valid hardened production env", () => {
    const audit = evaluateProductionReadinessConfig(validProdEnv);
    expect(audit.ready).toBe(true);
    expect(audit.errors).toHaveLength(0);
    expect(audit.checks).toHaveLength(10);
    expect(audit.checks.every((c) => c.passed)).toBe(true);
    expect(() => assertProductionStartupConfig(validProdEnv)).not.toThrow();
  });

  it("fails fast on weak/colliding secrets, wildcard CORS, non-TLS DB, missing LLM key, or serverless /mcp", () => {
    const brokenEnv: Record<string, string> = {
      ...validProdEnv,
      DATABASE_URL: "postgresql://user:pass@localhost:5432/twiggy_dev",
      JWT_SECRET: "change-me-short",
      COOKIE_SECRET: "change-me-short",
      CORS_ORIGIN: "*",
      PUBLIC_MCP_URL: "https://twiggy-genie.vercel.app/mcp",
      GOOGLE_GENERATIVE_AI_API_KEY: "",
    };

    const audit = evaluateProductionReadinessConfig(brokenEnv);
    expect(audit.ready).toBe(false);
    expect(audit.errors.length).toBeGreaterThanOrEqual(5);
    expect(() => assertProductionStartupConfig(brokenEnv)).toThrow(
      /Production configuration validation failed/,
    );
  });

  it("enforces strict HTTPS CORS origin parsing in production while allowing localhost in development", () => {
    expect(resolveCorsOrigins("http://localhost:3000", "development")).toEqual([
      "http://localhost:3000",
    ]);
    expect(
      resolveCorsOrigins(
        "https://twiggy-genie.vercel.app/, https://admin.twiggy.app",
        "production",
      ),
    ).toEqual(["https://twiggy-genie.vercel.app", "https://admin.twiggy.app"]);

    expect(() => resolveCorsOrigins("*", "production")).toThrow(/wildcard/i);
    expect(() => resolveCorsOrigins("http://twiggy-genie.vercel.app", "production")).toThrow(
      /https:\/\//i,
    );
  });

  it("documents 5 rate-limit tiers and verifies PostgreSQL backup & secret-scanner scripts exist", () => {
    expect(PRODUCTION_RATE_LIMIT_POLICIES.map((p) => p.tier)).toEqual([
      "global",
      "auth",
      "security",
      "eval_token",
      "mcp",
    ]);
    expect(DATABASE_BACKUP_STRATEGY.pitrWindowDays).toBeGreaterThanOrEqual(7);
    expect(DATABASE_BACKUP_STRATEGY.logicalDumpRetentionDays).toBeGreaterThanOrEqual(14);

    for (const rel of [
      DATABASE_BACKUP_STRATEGY.backupScript,
      DATABASE_BACKUP_STRATEGY.restoreScript,
      DATABASE_BACKUP_STRATEGY.workflowFile,
      "scripts/scan_secrets.py",
    ]) {
      expect(fs.existsSync(path.resolve(process.cwd(), rel)), `Missing ${rel}`).toBe(true);
    }
  });
});
