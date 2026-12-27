#!/usr/bin/env tsx
/**
 * Twiggy Genie — Step 7.4 Standalone External MCP Test Client CLI
 *
 * Connects directly to any local or remote Twiggy `/mcp` Streamable HTTP endpoint
 * using ONLY a Bearer JWT token (from `--token` or freshly provisioned via
 * `POST /api/eval/token`), with ZERO dependency on Genie web frontend cookies.
 *
 * Usage:
 *   pnpm mcp:test-client
 *   pnpm mcp:test-client -- --api-url http://localhost:4000 --mcp-url http://localhost:4000/mcp --city Hyderabad --diet veg
 *   pnpm mcp:test-client -- --mcp-url https://api.twiggy.example.com/mcp --token <BEARER_JWT>
 */
import type { DatasetCity, DietType } from "@twiggy/contracts";
import { provisionEvalBearerToken, TwiggyMcpTestClient } from "@twiggy/mcp-server";

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return undefined;
  return process.argv[idx + 1];
}

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

async function main() {
  const apiBaseUrl = getArg("--api-url") ?? process.env.TWIGGY_API_URL ?? "http://localhost:4000";
  const mcpUrl =
    getArg("--mcp-url") ?? process.env.TWIGGY_MCP_URL ?? `${apiBaseUrl.replace(/\/+$/, "")}/mcp`;
  const city = (getArg("--city") ?? "Hyderabad") as DatasetCity;
  const diet = (getArg("--diet") ?? "veg") as DietType;
  const budgetArg = getArg("--budget");
  const budget = budgetArg ? Number(budgetArg) : 800;
  const skipCancel = hasFlag("--skip-cancel");

  let bearerToken = getArg("--token") ?? process.env.TWIGGY_MCP_TOKEN;
  if (!bearerToken) {
    console.log(`[1/3] Provisioning fresh eval Bearer token from ${apiBaseUrl}/api/eval/token...`);
    bearerToken = await provisionEvalBearerToken({
      apiBaseUrl,
      city,
      diet,
      allergens: ["peanuts"],
      budget,
    });
    console.log("      Token provisioned (isolated eval user, zero web cookies).");
  }

  console.log(`[2/3] Connecting standalone MCP SDK client to ${mcpUrl}...`);
  const client = new TwiggyMcpTestClient({
    mcpUrl,
    bearerToken,
    clientName: "twiggy-cli-test-client",
  });

  try {
    await client.connect();
    console.log("[3/3] Running full 8-tool Streamable HTTP smoke journey...");
    const report = await client.runSmokeJourney({ city, skipCancel });

    for (const step of report.steps) {
      const tag = step.passed ? "PASS" : "FAIL";
      console.log(
        `  [${tag}] 0${step.step}. ${step.tool.padEnd(20)} (${step.durationMs}ms) — ${step.summary}`,
      );
    }

    console.log("\nStructured Verification Summary:");
    console.log(JSON.stringify(report, null, 2));

    if (!report.passed) {
      process.exitCode = 1;
    }
  } finally {
    await client.disconnect();
  }
}

void main().catch((err) => {
  console.error("[FATAL] Standalone MCP test client failed:", err);
  process.exit(1);
});
