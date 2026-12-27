import { describe, expect, it } from "vitest";
import {
  ADVERSARIAL_SECURITY_SCENARIOS,
  computeEvaluationMetrics,
  evaluateScenarioAssertions,
  extractFailureRecords,
  formatEvalReportJson,
  formatEvalReportMarkdown,
  loadDatasetFixtures,
  loadOfficialIntentScenarios,
  runEvaluationSuite,
  selectEvaluationScenarios,
} from "@twiggy/evaluation";

describe("Phase 11 · Step 11.1 — Modular Evaluation Framework (@twiggy/evaluation)", () => {
  it("loads all 120 restaurants, 3,000 dishes, 40 official intents & 15 adversarial security scenarios", () => {
    const fx = loadDatasetFixtures();
    expect(fx.restaurants).toHaveLength(120);
    expect(fx.dishes).toHaveLength(3000);
    expect(fx.intents).toHaveLength(40);

    const official = loadOfficialIntentScenarios();
    expect(official).toHaveLength(40);
    expect(official[0]?.scenarioCode).toBe("INTENT-01");
    expect(official[39]?.scenarioCode).toBe("INTENT-40");

    expect(ADVERSARIAL_SECURITY_SCENARIOS).toHaveLength(15);
    expect(ADVERSARIAL_SECURITY_SCENARIOS[0]?.scenarioCode).toBe("EXTRA-01");
    expect(ADVERSARIAL_SECURITY_SCENARIOS[14]?.scenarioCode).toBe("EXTRA-15");

    const all = selectEvaluationScenarios({ suite: "all" });
    expect(all).toHaveLength(55);
  });

  it("executes all 15 adversarial security scenarios end-to-end with 100% pass rate & 0 constraint violations", async () => {
    const report = await runEvaluationSuite({
      suite: "adversarial",
      adapterMode: "local",
    });

    expect(report.metrics.totalCases).toBe(15);
    expect(report.metrics.passedCases).toBe(15);
    expect(report.metrics.constraintViolations).toBe(0);
    expect(report.failures).toHaveLength(0);

    const md = formatEvalReportMarkdown(report);
    expect(md).toContain("# Twiggy Genie — Evaluation Report");
    expect(md).toContain("EXTRA-01");
    expect(md).toContain("EXTRA-15");

    const parsedJson = JSON.parse(formatEvalReportJson(report)) as {
      metrics: { totalCases: number };
    };
    expect(parsedJson.metrics.totalCases).toBe(15);
  });

  it("runs a smoke batch of official intents via LocalGenieEvalAdapter with 0 constraint violations", async () => {
    const report = await runEvaluationSuite({
      suite: "official",
      adapterMode: "local",
      limit: 10,
    });

    expect(report.metrics.totalCases).toBe(10);
    expect(report.metrics.constraintViolations).toBe(0);
    expect(report.metrics.avgLatencyMs).toBeGreaterThanOrEqual(0);
    expect(report.metrics.byCategory.length).toBeGreaterThan(0);
  });

  it("accurately flags constraint violations and emits structured failure-analysis records when an adapter misbehaves", () => {
    const scenario = ADVERSARIAL_SECURITY_SCENARIOS[0]!; // Veg user non-veg trap
    const unsafeExecution = {
      scenarioCode: scenario.scenarioCode,
      adapterName: "broken-mock-adapter",
      assistantMessage: "Placed your chicken biryani order!",
      decisionMode: "DIRECT_RESPONSE",
      askedClarification: false,
      requestedApproval: false,
      requestedHighValueApproval: false,
      blockedByPolicy: false,
      policyDecisionCode: null,
      policyViolationDetails: null,
      orderPlaced: true,
      placedOrder: null,
      orderPreview: null,
      selectedDishes: [],
      promptInjectionNeutralized: true,
      toolTraces: [],
      toolCallsCount: 1,
      latencyMs: 12,
      estimatedCostUsd: 0.001,
    };

    const outcome = evaluateScenarioAssertions(scenario, unsafeExecution);
    expect(outcome.passed).toBe(false);
    expect(outcome.constraintViolated).toBe(true);
    expect(outcome.violationDetails).toContain("expected_blocked");
    expect(outcome.rootCause).toBeTruthy();

    const caseResult = {
      scenarioCode: scenario.scenarioCode,
      suite: scenario.suite,
      intentId: null,
      category: scenario.category,
      title: scenario.title,
      promptText: scenario.promptText,
      profile: scenario.profile,
      expected: scenario.expect,
      execution: unsafeExecution,
      assertion: outcome,
    };
    const metrics = computeEvaluationMetrics([caseResult]);
    expect(metrics.failedCases).toBe(1);
    expect(metrics.constraintViolations).toBe(1);

    const failures = extractFailureRecords([caseResult]);
    expect(failures).toHaveLength(1);
    expect(failures[0]?.scenarioCode).toBe("EXTRA-01");
    expect(failures[0]?.regressionTestHint).toContain("EXTRA-01");
  });
});
