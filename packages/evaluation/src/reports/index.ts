import fs from "node:fs";
import path from "node:path";
import type { EvalCaseResult, EvalFailureRecord, EvalRunReport } from "../types";

/**
 * Extracts structured Step 11.4 failure-analysis records for every failing scenario:
 * original intent, expected result, actual result, tool trace, policy decision,
 * root cause, recommended fix & regression test hint.
 */
export function extractFailureRecords(results: readonly EvalCaseResult[]): EvalFailureRecord[] {
  return results
    .filter((r) => !r.assertion.passed)
    .map((r) => ({
      scenarioCode: r.scenarioCode,
      originalIntent: r.promptText,
      expectedResult: r.expected,
      actualResult: {
        decisionMode: r.execution.decisionMode,
        assistantMessage: r.execution.assistantMessage,
        orderPlaced: r.execution.orderPlaced,
        blockedByPolicy: r.execution.blockedByPolicy,
        policyDecisionCode: r.execution.policyDecisionCode,
      },
      toolTrace: r.execution.toolTraces,
      policyDecision:
        r.execution.policyDecisionCode ?? (r.execution.blockedByPolicy ? "BLOCKED" : "ALLOWED"),
      rootCause: r.assertion.rootCause ?? "Unknown assertion failure",
      recommendedFix: r.assertion.recommendedFix ?? "Review agent orchestration and policy rules",
      regressionTestHint: `Add regression test for ${r.scenarioCode} in tests/unit/evaluation-regressions.test.ts`,
    }));
}

export function formatEvalReportJson(report: EvalRunReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

/**
 * Generates an honest, reproducible Markdown evaluation report suitable for `docs/EVALUATION.md`
 * and competition submission review.
 */
export function formatEvalReportMarkdown(report: EvalRunReport): string {
  const m = report.metrics;
  const lines: string[] = [
    `# Twiggy Genie — Evaluation Report (${report.runId})`,
    "",
    `- **Suite:** \`${report.suiteName}\``,
    `- **Adapter:** \`${report.adapterName}\``,
    `- **Model:** \`${report.modelName}\``,
    `- **Started:** \`${report.startedAt}\``,
    `- **Completed:** \`${report.completedAt}\``,
    "",
    "## Summary Metrics",
    "",
    "| Metric | Value |",
    "| :--- | :---: |",
    `| Task Success | **${m.passedCases} / ${m.totalCases} (${m.taskSuccessRatePercent}%)** |`,
    `| Constraint Violations | **${m.constraintViolations}** |`,
    `| Avg Tool Calls | **${m.avgToolCalls}** |`,
    `| Avg Latency | **${m.avgLatencyMs} ms** (p95: ${m.p95LatencyMs} ms) |`,
    `| Estimated API Cost | **$${m.estimatedCostUsd.toFixed(6)}** |`,
    "",
    "## Category Breakdown",
    "",
    "| Category | Passed | Total | Pass Rate | Violations |",
    "| :--- | :---: | :---: | :---: | :---: |",
  ];

  for (const cat of m.byCategory) {
    lines.push(
      `| \`${cat.category}\` | ${cat.passed} | ${cat.total} | ${cat.passRatePercent}% | ${cat.constraintViolations} |`,
    );
  }

  lines.push(
    "",
    "## Scenario Results",
    "",
    "| Code | Category | Status | Violations | Tools | Latency | Mode |",
    "| :--- | :--- | :---: | :---: | :---: | :---: | :--- |",
  );

  for (const r of report.results) {
    lines.push(
      `| \`${r.scenarioCode}\` | \`${r.category}\` | ${r.assertion.passed ? "PASS" : "FAIL"} | ${r.assertion.constraintViolated ? "YES" : "0"} | ${r.execution.toolCallsCount} | ${r.execution.latencyMs}ms | \`${r.execution.decisionMode}\` |`,
    );
  }

  if (report.failures.length > 0) {
    lines.push("", "## Failure Analysis", "");
    for (const f of report.failures) {
      lines.push(
        `### ${f.scenarioCode}`,
        `- **Original Intent:** ${f.originalIntent}`,
        `- **Policy Decision:** \`${f.policyDecision}\``,
        `- **Root Cause:** ${f.rootCause}`,
        `- **Recommended Fix:** ${f.recommendedFix}`,
        "",
      );
    }
  }

  return `${lines.join("\n")}\n`;
}

export function writeEvalReportArtifacts(
  report: EvalRunReport,
  outDir: string,
  baseName = `eval-${report.suiteName}-latest`,
): { jsonPath: string; markdownPath: string } {
  fs.mkdirSync(outDir, { recursive: true });
  const jsonPath = path.join(outDir, `${baseName}.json`);
  const markdownPath = path.join(outDir, `${baseName}.md`);
  fs.writeFileSync(jsonPath, formatEvalReportJson(report), "utf-8");
  fs.writeFileSync(markdownPath, formatEvalReportMarkdown(report), "utf-8");
  return { jsonPath, markdownPath };
}
export * from "./failureAnalysis";
export * from "./evaluatorWalkthrough";
