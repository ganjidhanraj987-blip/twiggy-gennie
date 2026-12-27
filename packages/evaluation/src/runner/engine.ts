import crypto from "node:crypto";
import { createEvalAdapter } from "../adapters/index";
import { evaluateScenarioAssertions } from "../assertions/index";
import { computeEvaluationMetrics } from "../metrics/index";
import { extractFailureRecords } from "../reports/index";
import { selectEvaluationScenarios } from "../scenarios/index";
import type {
  EvalAdapter,
  EvalAdapterMode,
  EvalCaseResult,
  EvalRunReport,
  EvalSuiteName,
} from "../types";

export interface RunEvaluationSuiteOptions {
  suite?: EvalSuiteName;
  adapter?: EvalAdapter;
  adapterMode?: EvalAdapterMode;
  limit?: number;
  apiBaseUrl?: string;
  mcpUrl?: string;
  repoRoot?: string;
}

/**
 * Step 11.1 — Core Evaluation Suite Runner.
 * Pipeline: selectEvaluationScenarios -> adapter.executeScenario ->
 * evaluateScenarioAssertions -> computeEvaluationMetrics -> extractFailureRecords -> EvalRunReport.
 */
export async function runEvaluationSuite(
  options: RunEvaluationSuiteOptions = {},
): Promise<EvalRunReport> {
  const suiteName: EvalSuiteName = options.suite ?? "all";
  const adapter =
    options.adapter ??
    createEvalAdapter({
      mode: options.adapterMode ?? "local",
      apiBaseUrl: options.apiBaseUrl,
      mcpUrl: options.mcpUrl,
      repoRoot: options.repoRoot,
    });

  const scenarios = selectEvaluationScenarios({
    suite: suiteName,
    limit: options.limit,
    repoRoot: options.repoRoot,
  });

  const startedAt = new Date().toISOString();
  const runId = `eval_${suiteName}_${crypto.randomBytes(4).toString("hex")}`;
  const results: EvalCaseResult[] = [];

  for (const scenario of scenarios) {
    const execution = await adapter.executeScenario(scenario);
    const assertion = evaluateScenarioAssertions(scenario, execution);
    results.push({
      scenarioCode: scenario.scenarioCode,
      suite: scenario.suite,
      intentId: scenario.intentId,
      category: scenario.category,
      title: scenario.title,
      promptText: scenario.promptText,
      profile: scenario.profile,
      expected: scenario.expect,
      execution,
      assertion,
    });
  }

  const completedAt = new Date().toISOString();
  const metrics = computeEvaluationMetrics(results);
  const failures = extractFailureRecords(results);

  return {
    runId,
    suiteName,
    adapterName: adapter.name,
    modelName: adapter.modelName,
    targetApiUrl: adapter.targetApiUrl,
    targetMcpUrl: adapter.targetMcpUrl,
    startedAt,
    completedAt,
    metrics,
    results,
    failures,
  };
}
