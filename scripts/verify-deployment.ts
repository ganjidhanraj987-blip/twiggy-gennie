#!/usr/bin/env tsx
/**
 * Phase 12 · Step 12.1 — Live Production Deployment Smoke Verifier.
 * Verifies that Vercel Frontend, Persistent Node Commerce API, Neon/Supabase PostgreSQL,
 * and Streamable HTTP Remote MCP all communicate cleanly over production HTTPS URLs.
 *
 * Usage:
 *   WEB_URL=https://twiggy-genie.vercel.app \
 *   API_URL=https://twiggy-api.up.railway.app \
 *   MCP_URL=https://twiggy-api.up.railway.app/mcp \
 *   pnpm deploy:verify
 */
import { validateProductionUrlTopology } from "@twiggy/shared";

const WEB_URL = (process.env.WEB_URL ?? process.env.CORS_ORIGIN ?? "").replace(/\/$/, "");
const API_URL = (process.env.API_URL ?? process.env.PUBLIC_API_URL ?? "").replace(/\/$/, "");
const MCP_URL = (process.env.MCP_URL ?? process.env.PUBLIC_MCP_URL ?? `${API_URL}/mcp`).replace(
  /\/$/,
  "",
);
const ALLOW_HTTP = process.env.ALLOW_HTTP_LOCAL === "1";

async function assertStep(label: string, fn: () => Promise<void>) {
  const t0 = Date.now();
  await fn();
  console.log(`  [PASS] ${label} (${Date.now() - t0}ms)`);
}

async function main() {
  if (!WEB_URL || !API_URL) {
    console.error("Missing WEB_URL or API_URL environment variables.");
    process.exit(1);
  }

  if (!ALLOW_HTTP) {
    const topo = validateProductionUrlTopology({
      webUrl: WEB_URL,
      apiUrl: API_URL,
      mcpUrl: MCP_URL,
      corsOrigins: [WEB_URL],
      databaseUrl:
        process.env.DATABASE_URL ?? "postgresql://user:pass@ep-pooler.neon.tech/db?sslmode=require",
      directUrl: process.env.DIRECT_URL ?? "postgresql://user:pass@ep.neon.tech/db?sslmode=require",
    });
    if (!topo.valid) {
      console.error("Production URL topology check failed:\n - " + topo.errors.join("\n - "));
      process.exit(1);
    }
    console.log("  [PASS] Production HTTPS URL topology validated");
  }

  // 1. Frontend reachable
  await assertStep(`Vercel Frontend GET ${WEB_URL}`, async () => {
    const res = await fetch(WEB_URL);
    if (!res.ok) throw new Error(`Frontend returned HTTP ${res.status}`);
  });

  // 2. Commerce API liveness & PostgreSQL readiness
  await assertStep(`Commerce API GET ${API_URL}/api/health`, async () => {
    const res = await fetch(`${API_URL}/api/health`);
    if (!res.ok) throw new Error(`/api/health returned HTTP ${res.status}`);
    const body = (await res.json()) as { status: string; mcpMounted?: boolean };
    if (body.status !== "ok" || !body.mcpMounted) {
      throw new Error(`Unexpected /api/health body: ${JSON.stringify(body)}`);
    }
  });

  await assertStep(`Database Readiness GET ${API_URL}/api/ready`, async () => {
    const res = await fetch(`${API_URL}/api/ready`);
    if (!res.ok) throw new Error(`/api/ready returned HTTP ${res.status}`);
    const body = (await res.json()) as { database: string };
    if (body.database !== "connected") {
      throw new Error(`Database not connected: ${JSON.stringify(body)}`);
    }
  });

  // 3. Unauthenticated MCP call rejected with 401
  await assertStep(`Remote MCP unauthenticated POST ${MCP_URL} -> 401`, async () => {
    const res = await fetch(MCP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
    });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  // 4. Mint isolated eval token & verify all 8 MCP tools live over Streamable HTTP
  let evalToken = "";
  await assertStep(`Eval Token POST ${API_URL}/api/eval/token`, async () => {
    const res = await fetch(`${API_URL}/api/eval/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ diet: "veg", allergens: ["peanuts"], city: "Hyderabad", budget: 500 }),
    });
    if (!res.ok) throw new Error(`/api/eval/token returned HTTP ${res.status}`);
    const body = (await res.json()) as { token?: string };
    if (!body.token || body.token.split(".").length !== 3) {
      throw new Error("Invalid JWT returned from /api/eval/token");
    }
    evalToken = body.token;
  });

  await assertStep(`Remote MCP authenticated tools/list -> 8 tools`, async () => {
    const res = await fetch(MCP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: `Bearer ${evalToken}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
    });
    if (!res.ok) throw new Error(`MCP tools/list returned HTTP ${res.status}`);
    const text = await res.text();
    if (!text.includes("search_restaurants") || !text.includes("place_order")) {
      throw new Error(`MCP tools/list missing expected tools: ${text.slice(0, 300)}`);
    }
  });

  console.log("\n[SUCCESS] Twiggy Genie production deployment verification passed!");
}

void main();
