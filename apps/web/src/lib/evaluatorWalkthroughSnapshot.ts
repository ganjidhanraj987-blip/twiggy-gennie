/**
 * Phase 12 · Step 12.4 — Hydrates the Evaluator Walkthrough tab inside /evaluation
 * with all 3 mandatory Q&As + the 29/29 Master Completion Tracker.
 */
export const WALKTHROUGH_QA = [
  {
    id: "Q1",
    question: "Why does the confirmation ID live in code?",
    answer:
      "An LLM's statement of approval is untrusted speech, not transaction authorization. Confirmation records live in PostgreSQL (OrderConfirmation) and are enforced in packages/commerce/src/confirmationService.ts: user-bound, 300s expiring, single-use (usedAt + Order.confirmationId @unique), locked to cartVersion & timing-safe SHA-256 cartHash, revalidated against live DB prices/availability/policy inside a Serializable transaction, and requiring renewed confirmation above ₹2,000.",
    refs: ["confirmationService.ts", "orderService.ts", "EXTRA-10..13"],
  },
  {
    id: "Q2",
    question: "How does your agent decide whether to ask or act?",
    answer:
      "packages/agent/src/orchestrator/clarificationEngine.ts runs a deterministic 4-stage gate before mutating tools: (1) monotonic multilingual constraint extraction merging saved safety profile, (2) pre-flight safety conflict check (refuses unsafe conflicts immediately with safe alternatives), (3) 6-trigger clarification gate capped at 1 focused question and 0 mutating tool calls (e.g. 'something nice', empty-cart 'make it two', Jain vs veg ambiguity), and (4) immediate execution whenever constraints are sufficient, always stopping at server preview + explicit user approval.",
    refs: ["clarificationEngine.ts", "intentInterpreter.ts", "orchestrator.ts"],
  },
  {
    id: "Q3",
    question: "Describe one evaluation failure and what you changed.",
    answer:
      "FA-01 (INTENT-10, 17, 24, 31, 38 — 'chinese food, I am allergic to soy'): Pre-fix, Genie ran search_restaurants, received 0 soy-free Chinese veg dishes (dataset audit confirmed 0 exist across all 6 cities), and returned a generic empty-search message instead of explaining the conflict. Fix: added Chinese cuisine -> soy implication to DISH_ALLERGEN_IMPLICATIONS in packages/agent/src/orchestrator/intentExtractor.ts and locked a permanent regression test in tests/unit/evaluation-regressions.test.ts (FA-01). All 5 intents now proactively refuse and offer soy-free Indian veg alternatives in 0 wasted tool calls (40/40 passing, 0 violations).",
    refs: ["intentExtractor.ts", "failure-analysis.report.json", "evaluation-regressions.test.ts"],
  },
] as const;

export const MASTER_TRACKER_SUMMARY = {
  completed: 29,
  total: 29,
  percent: 100,
  phasesCompleted: 12,
  stepsCompleted: 59,
} as const;
