import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  EVALUATOR_WALKTHROUGH_ANSWERS,
  MASTER_COMPLETION_CHECKLIST,
  RESOLVED_EVALUATION_FAILURES,
} from "@twiggy/evaluation";

const ROOT = process.cwd();

describe("Phase 12 · Step 12.4 — Evaluator Walkthrough & 29/29 Master Sign-Off", () => {
  it("provides detailed, code-grounded answers for all 3 mandatory evaluator questions (Q1, Q2, Q3)", () => {
    expect(EVALUATOR_WALKTHROUGH_ANSWERS.map((a) => a.id)).toEqual(["Q1", "Q2", "Q3"]);

    const q1 = EVALUATOR_WALKTHROUGH_ANSWERS[0]!;
    expect(q1.question).toContain("confirmation ID");
    expect(q1.keyPoints.join(" ")).toContain("300s TTL");
    expect(q1.keyPoints.join(" ")).toContain("cartHash");
    expect(q1.keyPoints.join(" ")).toContain("₹2,000");

    const q2 = EVALUATOR_WALKTHROUGH_ANSWERS[1]!;
    expect(q2.question).toContain("ask or act");
    expect(q2.keyPoints.join(" ")).toContain("evaluateClarificationNeed");
    expect(q2.keyPoints.join(" ")).toContain("questionCount <= 1");

    const q3 = EVALUATOR_WALKTHROUGH_ANSWERS[2]!;
    expect(q3.question).toContain("evaluation failure");
    expect(q3.headlineAnswer).toContain("FA-01");
    expect(q3.keyPoints.join(" ")).toContain("INTENT-10");
    expect(q3.keyPoints.join(" ")).toContain("intentExtractor.ts");
    expect(q3.keyPoints.join(" ")).toContain("evaluation-regressions.test.ts");
    expect(RESOLVED_EVALUATION_FAILURES.some((f) => f.failureId === "FA-01")).toBe(true);
  });

  it("verifies all 29 / 29 Master Completion Checklist items are completed and docs/EVALUATOR_WALKTHROUGH.md exists", () => {
    expect(MASTER_COMPLETION_CHECKLIST).toHaveLength(29);
    expect(MASTER_COMPLETION_CHECKLIST.every((item) => item.completed)).toBe(true);

    const walkthroughDoc = fs.readFileSync(
      path.resolve(ROOT, "docs/EVALUATOR_WALKTHROUGH.md"),
      "utf-8",
    );
    expect(walkthroughDoc).toContain("Question 1: Why does the confirmation ID live in code?");
    expect(walkthroughDoc).toContain(
      "Question 2: How does your agent decide whether to ask or act?",
    );
    expect(walkthroughDoc).toContain(
      "Question 3: Describe one evaluation failure and what you changed.",
    );
    expect(walkthroughDoc).toContain("29 / 29");
  });
});
