import { pathToFileURL } from "node:url";
import path from "node:path";
import { writeEvalReportArtifacts } from "../reports/index";
import type { EvalAdapterMode, EvalSuiteName } from "../types";
import { runEvaluationSuite } from "./engine";

export * from "./engine";
export * from "./official40";
export * from "./adversarial15";
export * from "./failureAnalysisReport";

export interface EvalSummaryReport {
  totalIntents: number;
  passed: number;
  constraintViolations: number;
  avgToolCalls: number;
  avgLatencyMs: number;
  estimatedCostUsd: number;
}

function parseCliFlag(argv: readonly string[], key: string): string | undefined {
  const prefix = `--${key}=`;
  const hit = argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

async function runCli() {
  const args = process.argv.slice(2);
  const suite = (parseCliFlag(args, "suite") ?? "all") as EvalSuiteName;
  const adapterMode = (parseCliFlag(args, "adapter") ?? "local") as EvalAdapterMode;
  const limitRaw = parseCliFlag(args, "limit");
  const outDir = parseCliFlag(args, "out");

  const report = await runEvaluationSuite({
    suite,
    adapterMode,
    limit: limitRaw ? Number(limitRaw) : undefined,
  });

  const m = report.metrics;
  console.log(
    `[twiggy:evaluation] ${report.runId} (${report.suiteName} via ${report.adapterName})`,
  );
  console.log(
    `  Task Success         : ${m.passedCases}/${m.totalCases} (${m.taskSuccessRatePercent}%)`,
  );
  console.log(`  Constraint Violations: ${m.constraintViolations}`);
  console.log(`  Avg Tool Calls       : ${m.avgToolCalls}`);
  console.log(`  Avg Latency          : ${m.avgLatencyMs}ms (p95: ${m.p95LatencyMs}ms)`);
  console.log(`  Estimated Cost       : $${m.estimatedCostUsd.toFixed(6)}`);

  if (outDir) {
    const written = writeEvalReportArtifacts(report, path.resolve(outDir));
    console.log(`  Report JSON          : ${written.jsonPath}`);
    console.log(`  Report Markdown      : ${written.markdownPath}`);
  }

  if (m.constraintViolations > 0) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void runCli();
}
