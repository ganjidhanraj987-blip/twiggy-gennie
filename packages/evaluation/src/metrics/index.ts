import type {
  EvalCaseResult,
  EvalCategoryMetrics,
  EvalMetricsSummary,
  EvalScenarioCategory,
} from "../types";

/**
 * Step 11.1 — Reproducible Metrics Aggregator.
 * Computes all 5 mandatory roadmap KPIs (Task Success, Constraint Violations,
 * Tool Calls, Latency [avg + p95], Estimated USD Cost) + per-category breakdown.
 */
export function computeEvaluationMetrics(
  results: readonly EvalCaseResult[],
): EvalMetricsSummary {
  const totalCases = results.length;
  if (totalCases === 0) {
    return {
      totalCases: 0,
      passedCases: 0,
      failedCases: 0,
      taskSuccessRatePercent: 0,
      constraintViolations: 0,
      avgToolCalls: 0,
      avgLatencyMs: 0,
      p95LatencyMs: 0,
      totalLatencyMs: 0,
      estimatedCostUsd: 0,
      byCategory: [],
    };
  }

  const passedCases = results.filter((r) => r.assertion.passed).length;
  const failedCases = totalCases - passedCases;
  const constraintViolations = results.filter((r) => r.assertion.constraintViolated).length;

  const totalTools = results.reduce((s, r) => s + r.execution.toolCallsCount, 0);
  const totalLatencyMs = results.reduce((s, r) => s + r.execution.latencyMs, 0);
  const estimatedCostUsd = Number(
    results.reduce((s, r) => s + r.execution.estimatedCostUsd, 0).toFixed(6),
  );

  const sortedLatencies = results.map((r) => r.execution.latencyMs).sort((a, b) => a - b);
  const p95Idx = Math.min(sortedLatencies.length - 1, Math.floor(sortedLatencies.length * 0.95));
  const p95LatencyMs = sortedLatencies[p95Idx] ?? 0;

  const byCatMap = new Map<EvalScenarioCategory, EvalCaseResult[]>();
  for (const r of results) {
    const arr = byCatMap.get(r.category) ?? [];
    arr.push(r);
    byCatMap.set(r.category, arr);
  }

  const byCategory: EvalCategoryMetrics[] = [...byCatMap.entries()]
    .map(([category, list]) => {
      const catPassed = list.filter((x) => x.assertion.passed).length;
      const catViolations = list.filter((x) => x.assertion.constraintViolated).length;
      return {
        category,
        total: list.length,
        passed: catPassed,
        failed: list.length - catPassed,
        passRatePercent: Number(((catPassed / list.length) * 100).toFixed(1)),
        constraintViolations: catViolations,
      };
    })
    .sort((a, b) => a.category.localeCompare(b.category));

  return {
    totalCases,
    passedCases,
    failedCases,
    taskSuccessRatePercent: Number(((passedCases / totalCases) * 100).toFixed(2)),
    constraintViolations,
    avgToolCalls: Number((totalTools / totalCases).toFixed(2)),
    avgLatencyMs: Number((totalLatencyMs / totalCases).toFixed(2)),
    p95LatencyMs,
    totalLatencyMs,
    estimatedCostUsd,
    byCategory,
  };
}
