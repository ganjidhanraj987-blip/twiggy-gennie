#!/usr/bin/env tsx
/**
 * Twiggy Genie — Step 7.5 Live Remote MCP Security Audit CLI
 *
 * Runs live adversarial security probes against a running Twiggy `/mcp` endpoint.
 * Usage:
 *   pnpm mcp:security-audit
 *   pnpm mcp:security-audit -- --api-url http://localhost:4000 --mcp-url http://localhost:4000/mcp
 */
import { runLiveMcpSecurityAudit } from "@twiggy/mcp-server";

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx === -1 ? undefined : process.argv[idx + 1];
}

async function main() {
  const apiBaseUrl = getArg("--api-url") ?? process.env.TWIGGY_API_URL ?? "http://localhost:4000";
  const mcpUrl =
    getArg("--mcp-url") ?? process.env.TWIGGY_MCP_URL ?? `${apiBaseUrl.replace(/\/+$/, "")}/mcp`;

  console.log(`[SECURITY AUDIT] Probing Remote MCP Server at ${mcpUrl}...`);
  const report = await runLiveMcpSecurityAudit({ apiBaseUrl, mcpUrl });

  for (const r of report.results) {
    const tag = r.passed ? "PASS" : "FAIL";
    console.log(
      `  [${tag}] ${r.vector.padEnd(28)} (${r.durationMs}ms) | expected=${r.expectedOutcome} | actual=${r.actualOutcome}`,
    );
  }

  console.log(
    `
Summary: ${report.vectorsPassed}/${report.vectorsTested} live security probes passed.`,
  );
  if (!report.allPassed) {
    process.exitCode = 1;
  }
}

void main().catch((err) => {
  console.error("[FATAL] MCP security audit failed:", err);
  process.exit(1);
});
