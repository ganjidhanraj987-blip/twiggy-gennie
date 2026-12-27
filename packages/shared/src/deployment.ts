/**
 * Phase 12 · Step 12.1 — Production Deployment Architecture & URL Topology Validator.
 * Enforces that Next.js (Vercel), Commerce API (Persistent Node), Streamable HTTP MCP
 * (Persistent Node), and PostgreSQL (Neon/Supabase) communicate strictly over production
 * HTTPS/TLS URLs with zero localhost leakage and proper streaming host guarantees.
 */

export interface ServiceDeploymentTarget {
  service: string;
  deploymentTarget: string;
  runtime: string;
  streamingRequired: boolean;
  healthEndpoint: string;
  notes: string;
}

export const TWIGGY_DEPLOYMENT_TOPOLOGY: readonly ServiceDeploymentTarget[] = [
  {
    service: "Next.js Frontend (@twiggy/web)",
    deploymentTarget: "Vercel",
    runtime: "Next.js 15 App Router (Edge Middleware + SSR)",
    streamingRequired: false,
    healthEndpoint: "/",
    notes:
      "Communicates with Commerce API & MCP exclusively through NEXT_PUBLIC_API_URL / NEXT_PUBLIC_MCP_URL HTTPS production URLs.",
  },
  {
    service: "Commerce API (@twiggy/api)",
    deploymentTarget: "Persistent Node Host (Railway / Render / Fly.io)",
    runtime: "Node.js 22 + Fastify 5 (non-root Alpine Docker container)",
    streamingRequired: true,
    healthEndpoint: "/api/ready",
    notes:
      "Supports long-lived SSE (/api/orders/stream, /api/genie/chat/stream) and unified /mcp Streamable HTTP (ADR-007).",
  },
  {
    service: "Remote MCP Server (@twiggy/mcp-server)",
    deploymentTarget: "Persistent Node Host with Streamable HTTP (Unified or Standalone)",
    runtime: "Node.js 22 + Official @modelcontextprotocol/sdk",
    streamingRequired: true,
    healthEndpoint: "/mcp/info",
    notes:
      "NEVER deployed to serverless functions; long-lived HTTP streaming timeouts tuned (keepAliveTimeout=65s, requestTimeout=0).",
  },
  {
    service: "PostgreSQL Database (@twiggy/database)",
    deploymentTarget: "Neon or Supabase Managed PostgreSQL 16",
    runtime: "PostgreSQL 16 (PgBouncer pooled DATABASE_URL + direct DIRECT_URL)",
    streamingRequired: false,
    healthEndpoint: "/api/ready",
    notes:
      "Requires sslmode=require TLS; Prisma runs migrations over DIRECT_URL and app queries over pooled DATABASE_URL.",
  },
  {
    service: "Evaluation Runner (@twiggy/evaluation)",
    deploymentTarget: "Local CLI & GitHub Actions CI/CD",
    runtime: "Node.js 22 (tsx / Vitest / Playwright)",
    streamingRequired: false,
    healthEndpoint: "CLI exit code",
    notes:
      "Targets production HTTPS URLs via EVAL_TARGET_API_URL & EVAL_TARGET_MCP_URL without touching frontend cookies.",
  },
  {
    service: "Application Logs (@twiggy/shared)",
    deploymentTarget: "Structured JSON Stdout -> Host Log Drain (Pino)",
    runtime: "Pino ISO-8601 JSON logger with secret/token redaction",
    streamingRequired: false,
    healthEndpoint: "stdout JSON",
    notes:
      "Redacts Authorization headers, cookies, passwords, JWTs, and LLM API keys; correlates every request via x-correlation-id.",
  },
] as const;

export interface ProductionUrlTopologyInput {
  webUrl: string;
  apiUrl: string;
  mcpUrl: string;
  corsOrigins: readonly string[];
  databaseUrl: string;
  directUrl?: string;
}

export interface ProductionUrlTopologyValidation {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"]);

function parseUrlSafe(raw: string): URL | null {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

/**
 * Validates that frontend, Commerce API, MCP server, CORS origins, and Neon/Supabase
 * database URLs form a safe, coherent production deployment topology.
 */
export function validateProductionUrlTopology(
  input: ProductionUrlTopologyInput,
): ProductionUrlTopologyValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  const web = parseUrlSafe(input.webUrl);
  const api = parseUrlSafe(input.apiUrl);
  const mcp = parseUrlSafe(input.mcpUrl);

  if (!web || web.protocol !== "https:") {
    errors.push(`webUrl must be a valid https:// URL (received "${input.webUrl}")`);
  } else if (LOCAL_HOSTNAMES.has(web.hostname)) {
    errors.push(`webUrl cannot point to localhost in production ("${input.webUrl}")`);
  }

  if (!api || api.protocol !== "https:") {
    errors.push(`apiUrl must be a valid https:// URL (received "${input.apiUrl}")`);
  } else if (LOCAL_HOSTNAMES.has(api.hostname)) {
    errors.push(`apiUrl cannot point to localhost in production ("${input.apiUrl}")`);
  }

  if (!mcp || mcp.protocol !== "https:") {
    errors.push(`mcpUrl must be a valid https:// URL (received "${input.mcpUrl}")`);
  } else {
    if (LOCAL_HOSTNAMES.has(mcp.hostname)) {
      errors.push(`mcpUrl cannot point to localhost in production ("${input.mcpUrl}")`);
    }
    if (!mcp.pathname.endsWith("/mcp")) {
      errors.push(`mcpUrl must end with "/mcp" (received "${input.mcpUrl}")`);
    }
    if (mcp.hostname.endsWith(".vercel.app")) {
      errors.push(
        `mcpUrl ("${input.mcpUrl}") must NOT be hosted on Vercel serverless; use a persistent Node host supporting Streamable HTTP.`,
      );
    }
  }

  if (web) {
    const normalizedWebOrigin = web.origin;
    const corsSet = new Set(input.corsOrigins.map((o) => o.trim().replace(/\/$/, "")));
    if (!corsSet.has(normalizedWebOrigin)) {
      errors.push(
        `CORS_ORIGIN must explicitly include production frontend origin "${normalizedWebOrigin}"`,
      );
    }
    if (corsSet.has("*")) {
      errors.push("CORS_ORIGIN must never use wildcard '*' with credentialed browser sessions.");
    }
  }

  if (
    !input.databaseUrl.startsWith("postgresql://") &&
    !input.databaseUrl.startsWith("postgres://")
  ) {
    errors.push("DATABASE_URL must be a valid PostgreSQL connection string.");
  } else if (!input.databaseUrl.includes("sslmode=require")) {
    errors.push("Production DATABASE_URL must enforce TLS via sslmode=require (Neon/Supabase).");
  }

  if (input.directUrl) {
    if (!input.directUrl.includes("sslmode=require")) {
      errors.push("Production DIRECT_URL must enforce TLS via sslmode=require.");
    }
  } else {
    warnings.push(
      "DIRECT_URL omitted; recommended for Prisma migrations against Neon/Supabase PgBouncer pools.",
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
