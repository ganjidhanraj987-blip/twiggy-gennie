import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  LOG_REDACT_PATHS,
  TWIGGY_DEPLOYMENT_TOPOLOGY,
  validateProductionUrlTopology,
} from "@twiggy/shared";

describe("Phase 12 · Step 12.1 — Production Deployment Architecture & URL Topology", () => {
  it("documents all 6 mandatory deployment targets (Vercel, Persistent Node API & MCP, Neon/Supabase, CI Eval, Structured Logs)", () => {
    expect(TWIGGY_DEPLOYMENT_TOPOLOGY).toHaveLength(6);
    const services = TWIGGY_DEPLOYMENT_TOPOLOGY.map((s) => s.service).join(" ");
    expect(services).toContain("Next.js");
    expect(services).toContain("Commerce API");
    expect(services).toContain("MCP Server");
    expect(services).toContain("PostgreSQL");
    expect(services).toContain("Evaluation");
    expect(services).toContain("Logs");
  });

  it("accepts a valid production HTTPS + TLS Neon/Supabase + persistent-Node MCP topology", () => {
    const res = validateProductionUrlTopology({
      webUrl: "https://twiggy-genie.vercel.app",
      apiUrl: "https://twiggy-api.up.railway.app",
      mcpUrl: "https://twiggy-api.up.railway.app/mcp",
      corsOrigins: ["https://twiggy-genie.vercel.app"],
      databaseUrl:
        "postgresql://owner:secret@ep-prod-pooler.aws.neon.tech/twiggy_prod?sslmode=require",
      directUrl: "postgresql://owner:secret@ep-prod.aws.neon.tech/twiggy_prod?sslmode=require",
    });

    expect(res.valid).toBe(true);
    expect(res.errors).toHaveLength(0);
    expect(res.warnings).toHaveLength(0);
  });

  it("rejects insecure HTTP, localhost URLs, Vercel-serverless MCP, wildcard CORS & non-TLS PostgreSQL in production", () => {
    const bad = validateProductionUrlTopology({
      webUrl: "http://localhost:3000",
      apiUrl: "http://127.0.0.1:4000",
      mcpUrl: "https://twiggy-genie.vercel.app/api/mcp-bad",
      corsOrigins: ["*"],
      databaseUrl: "postgresql://user:pass@db.example.com:5432/twiggy",
    });

    expect(bad.valid).toBe(false);
    expect(bad.errors.some((e) => e.includes("webUrl"))).toBe(true);
    expect(bad.errors.some((e) => e.includes("apiUrl"))).toBe(true);
    expect(bad.errors.some((e) => e.includes("Vercel serverless"))).toBe(true);
    expect(bad.errors.some((e) => e.includes('end with "/mcp"'))).toBe(true);
    expect(bad.errors.some((e) => e.includes("wildcard"))).toBe(true);
    expect(bad.errors.some((e) => e.includes("sslmode=require"))).toBe(true);
  });

  it("verifies deduplicated secret-redacting Pino logger & all deployment manifests exist", () => {
    expect(new Set(LOG_REDACT_PATHS).size).toBe(LOG_REDACT_PATHS.length);
    expect(LOG_REDACT_PATHS).toContain("req.headers.authorization");
    expect(LOG_REDACT_PATHS).toContain("*.DATABASE_URL");
    expect(LOG_REDACT_PATHS).toContain("*.JWT_SECRET");

    for (const rel of [
      "apps/web/vercel.json",
      "Dockerfile.api",
      "Dockerfile.mcp",
      ".dockerignore",
      "railway.json",
      "render.yaml",
      "docker-compose.prod.yml",
      "scripts/verify-deployment.ts",
      ".github/workflows/deploy-verify.yml",
    ]) {
      expect(fs.existsSync(path.resolve(process.cwd(), rel)), `Missing ${rel}`).toBe(true);
    }
  });
});
