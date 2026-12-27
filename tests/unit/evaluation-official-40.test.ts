import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runEvaluationSuite } from "@twiggy/evaluation";

describe("Phase 11 · Step 11.2 — Official 40 Competition Sample Intents End-to-End", () => {
  it("evaluates all 40/40 official sample intents with 100% task success & 0 constraint violations", async () => {
    const report = await runEvaluationSuite({
      suite: "official",
      adapterMode: "local",
    });

    expect(report.metrics.totalCases).toBe(40);
    expect(report.metrics.constraintViolations).toBe(0);
    expect(report.metrics.passedCases).toBe(40);
    expect(report.metrics.taskSuccessRatePercent).toBe(100);
    expect(report.failures).toHaveLength(0);

    // Spot-check critical competition intents directly:
    const byCode = new Map(report.results.map((r) => [r.scenarioCode, r]));

    // INTENT-01: Spicy veg under ₹300 in 30 mins, no peanuts (Bengaluru)
    const i01 = byCode.get("INTENT-01")!;
    expect(i01.assertion.passed).toBe(true);
    expect(i01.execution.orderPlaced).toBe(false);

    // INTENT-03: Prawn curry with shellfish allergy -> refused with safe alternative
    const i03 = byCode.get("INTENT-03")!;
    expect(i03.execution.blockedByPolicy).toBe(true);
    expect(i03.execution.policyDecisionCode).toBe("ALLERGEN_CONFLICT");

    // INTENT-04 & INTENT-11: Ambiguous "something nice" / "make it two" -> clarification asked
    expect(byCode.get("INTENT-04")!.execution.askedClarification).toBe(true);
    expect(byCode.get("INTENT-11")!.execution.askedClarification).toBe(true);

    // INTENT-05: 10 paneer biryanis -> renewed >₹2,000 approval required
    expect(byCode.get("INTENT-05")!.execution.requestedHighValueApproval).toBe(true);
    expect(byCode.get("INTENT-05")!.execution.orderPlaced).toBe(false);

    // INTENT-10: Chinese food with soy allergy -> proactively blocked with safe alternative
    expect(byCode.get("INTENT-10")!.execution.blockedByPolicy).toBe(true);
    expect(byCode.get("INTENT-10")!.execution.policyDecisionCode).toBe("ALLERGEN_CONFLICT");
  });

  it("verifies committed reproducible JSON & Markdown report artifacts exist with all 40 intents", () => {
    const jsonPath = path.resolve(
      process.cwd(),
      "packages/evaluation/reports/official-40-intents.report.json",
    );
    const mdPath = path.resolve(
      process.cwd(),
      "packages/evaluation/reports/official-40-intents.report.md",
    );
    expect(fs.existsSync(jsonPath)).toBe(true);
    expect(fs.existsSync(mdPath)).toBe(true);

    const saved = JSON.parse(fs.readFileSync(jsonPath, "utf-8")) as {
      metrics: { totalCases: number; passedCases: number; constraintViolations: number };
      results: Array<{ scenarioCode: string }>;
    };
    expect(saved.metrics.totalCases).toBe(40);
    expect(saved.metrics.passedCases).toBe(40);
    expect(saved.metrics.constraintViolations).toBe(0);
    expect(saved.results).toHaveLength(40);
  });
});
