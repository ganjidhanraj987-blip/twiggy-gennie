#!/usr/bin/env tsx
/**
 * Twiggy Genie — Step 8.1 Model Tool-Calling & Structured Output Smoke Tester
 *
 * Tests the configured LLM provider (or deterministic dry-run) against sample intents
 * from `dataset/processed/intents.normalized.json` before committing to a model.
 *
 * Usage:
 *   pnpm agent:smoke
 *   pnpm agent:smoke -- --mode live --limit 5
 */
import fs from "node:fs";
import path from "node:path";
import { getLlmProviderStatusReport, probeGenieModelReadiness } from "@twiggy/agent";

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx === -1 ? undefined : process.argv[idx + 1];
}

async function main() {
  const mode = (getArg("--mode") === "live" ? "live" : "dry-run") as "dry-run" | "live";
  const limit = Math.min(40, Math.max(1, Number(getArg("--limit") ?? 5)));

  const status = getLlmProviderStatusReport();
  console.log(
    `[GENIE MODEL SMOKE] mode=${mode} primary=${status.primaryProvider}/${status.primaryModel} ready=${status.ready} active=${status.activeProvider ?? "none"}`,
  );

  const intentsPath = path.resolve(process.cwd(), "dataset/processed/intents.normalized.json");
  const intents = JSON.parse(fs.readFileSync(intentsPath, "utf-8")) as Array<{
    id: number;
    text: string;
  }>;

  let passed = 0;
  let totalCostUsd = 0;
  let totalTokens = 0;

  for (const intent of intents.slice(0, limit)) {
    const res = await probeGenieModelReadiness({ prompt: intent.text, mode });
    if (res.ok) passed += 1;
    totalCostUsd += res.usage.estimatedCostUsd;
    totalTokens += res.usage.totalTokens;
    console.log(
      `  [${res.ok ? "PASS" : "FAIL"}] Intent #${String(intent.id).padStart(2, "0")} (${res.latencyMs}ms · ${res.usage.totalTokens} tok · $${res.usage.estimatedCostUsd.toFixed(6)}) — "${intent.text}"`,
    );
  }

  console.log(
    `
Summary: ${passed}/${limit} intents parsed cleanly | totalTokens=${totalTokens} | estCost=$${totalCostUsd.toFixed(6)}`,
  );
  if (passed !== limit) process.exitCode = 1;
}

void main().catch((err) => {
  console.error("[FATAL] Agent model smoke test failed:", err);
  process.exit(1);
});
