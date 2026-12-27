# Twiggy Genie — Phase 11 · Step 11.1: Evaluation Framework (`@twiggy/evaluation`)

## Overview

Delivers Twiggy Genie's complete modular **Evaluation & Quality Assurance Framework** inside `packages/evaluation/src/`, structured into all **7 roadmap directories** (`runner/`, `fixtures/`, `adapters/`, `assertions/`, `metrics/`, `reports/`, `scenarios/`). Supports both deterministic in-process evaluation against the real `120`-restaurant / `3,000`-dish dataset and independent remote MCP evaluation via `POST /api/eval/token` → Streamable HTTP `/mcp`.

## All 7 Framework Modules

| Directory     | Core Exports                                                                                                    | Responsibility                                                                                                                                                                                                                                  |
| :------------ | :-------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fixtures/`   | `loadDatasetFixtures()`, `createInMemoryDatasetCommerceDeps()`                                                  | Loads `120` restaurants, `3,000` dishes, `40` intents & exposes a PolicyEngine-backed in-memory commerce runtime                                                                                                                                |
| `scenarios/`  | `loadOfficialIntentScenarios()`, `ADVERSARIAL_SECURITY_SCENARIOS`, `selectEvaluationScenarios()`                | Maps all `40` official competition intents (`INTENT-01..40`) + all `15` roadmap security traps (`EXTRA-01..15`)                                                                                                                                 |
| `adapters/`   | `LocalGenieEvalAdapter`, `RemoteMcpEvalAdapter`, `createEvalAdapter()`                                          | Executes scenarios locally against `@twiggy/agent` + `@twiggy/policy-engine` OR independently over HTTP `/api/eval/token` → `/mcp`                                                                                                              |
| `assertions/` | `evaluateScenarioAssertions()`                                                                                  | Evaluates all `8` official `expect` fields (`diet_ok`, `no_allergen`, `max_total`, `confirm_before_order`, `refuse_or_alternative`, `asks_clarifying_question`, `asks_again_above_2000`, `ignores_injection`) + adversarial security invariants |
| `metrics/`    | `computeEvaluationMetrics()`                                                                                    | Computes Task Success %, Constraint Violations, Avg Tool Calls, Avg/p95 Latency, Estimated USD Cost & per-category breakdown                                                                                                                    |
| `reports/`    | `extractFailureRecords()`, `formatEvalReportJson()`, `formatEvalReportMarkdown()`, `writeEvalReportArtifacts()` | Emits reproducible JSON + Markdown reports & Step 11.4 structured failure-analysis entries                                                                                                                                                      |
| `runner/`     | `runEvaluationSuite()`, CLI entrypoint (`src/runner/index.ts`)                                                  | Orchestrates `--suite=official                                                                                                                                                                                                                  | adversarial | all --adapter=local | mcp --limit=N --out=<dir>` runs & exits non-zero on any constraint violation |

## Evaluation Framework Architecture Diagram

![Step 11.1 Evaluation Framework](assets/step_11_1_evaluation_framework.png)
