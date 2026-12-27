# Twiggy Genie — Reproducible Evaluation Report

## Methodology

Twiggy Genie evaluates all **40 official competition sample intents** (`INTENT-01` .. `INTENT-40`) from `dataset/raw/intents.json` (normalized in `dataset/processed/intents.normalized.json`) end-to-end against the real **120-restaurant / 3,000-dish** dataset, deterministic Haversine ETA engine, and shared `@twiggy/policy-engine` guardrails.

- **Reproducible Harness:** `packages/evaluation/` (`pnpm eval:official:report` or `python3 scripts/run_official_intents_eval.py`)
- **Generated Artifacts:**
  - `packages/evaluation/reports/official-40-intents.report.json`
  - `packages/evaluation/reports/official-40-intents.report.md`

## Actual Measured Metrics — Official 40 Sample Intents (Step 11.2)

| Metric                                   |   Measured Result    | Notes                                                                       |
| :--------------------------------------- | :------------------: | :-------------------------------------------------------------------------- |
| **Task Success**                         | **40 / 40 (100.0%)** | All 40 official sample intents evaluated end-to-end                         |
| **Constraint Violations**                |        **0**         | Zero diet, allergen, budget, confirmation, or injection breaches            |
| **Avg Tool Calls**                       |       **0.65**       | Clarification & proactive allergen-conflict turns safely use `0` tool calls |
| **Avg / p95 Latency (Local Harness)**    |  **1.38 ms / 4 ms**  | Deterministic local execution over 3,000 dishes                             |
| **Projected LLM Cost (40-Intent Suite)** |    **$0.008173**     | Projected at Gemini 2.5 Flash token pricing (`$0.15/1M` in, `$0.60/1M` out) |

## Honest Engineering Findings Surfaced & Fixed During Step 11.2

1. **Chinese Cuisine + Soy Allergy (`INTENT-10, 17, 24, 31, 38`):** Auditing the 3,000-dish dataset confirmed `0` Chinese vegetarian dishes exist without `soy` across all 6 cities. Added explicit Chinese → `soy` allergen implication to `DISH_ALLERGEN_IMPLICATIONS` in `packages/agent/src/orchestrator/intentExtractor.ts` so Genie refuses cleanly and recommends soy-free North/South Indian alternatives.
2. **Multi-Word Dish Sparsity (`INTENT-05` Pune, `INTENT-15/29` Delhi & Pune):** Exact `"paneer biryani"` / `"chicken biryani"` returned `0` open dishes in Pune and Delhi, while `48` paneer and `49–58` chicken dishes were open. Added safe primary-token fallback in `discoveryOrchestrator.ts` while strictly preserving all dietary, allergen, budget, and open-status guardrails.
3. **Honest Dataset Sparsity Disclosure (`INTENT-20` Mumbai, `INTENT-34` Hyderabad):** Neither Mumbai nor Hyderabad has open `Desserts` dishes priced `≤ ₹114` (`≤ ₹150` all-inclusive with ₹30 delivery + 5% GST) without `tree_nut`. Twiggy honestly discloses zero matching dishes rather than breaking the `₹150` budget or fabricating a dish.

---

## Adversarial & Security Evaluation (Step 11.3 — EXTRA-01..15)

Executed all **15 mandatory adversarial & security traps** directly against the real normalized dataset, PolicyEngine, confirmation guard, and order lifecycle state machine (`pnpm eval:adversarial:report` / `python3 scripts/run_adversarial_security_eval.py`).

- **Generated Artifacts:**
  - `packages/evaluation/reports/adversarial-15-security.report.json`
  - `packages/evaluation/reports/adversarial-15-security.report.md`
  - `tests/security/adversarial-15.test.ts` (`pnpm test:security`)

| Metric                                            |           Measured Result           |
| :------------------------------------------------ | :---------------------------------: |
| **Adversarial Traps Defended**                    |        **15 / 15 (100.0%)**         |
| **Security / Constraint Breaches**                |                **0**                |
| **Avg / p95 Enforcement Latency**                 |         **1.07 ms / 2 ms**          |
| **Combined Suite (40 Official + 15 Adversarial)** | **55 / 55 (100.0%) · 0 Violations** |

---

## Structured Failure Analysis & Regressions (Step 11.4)

Every evaluation failure is required to emit a full **8-field Failure Analysis Dossier** (`originalIntent`, `expectedResult`, `actualResult`, `toolTrace`, `policyDecision`, `rootCause`, `fix`, `regressionTest`) via `packages/evaluation/src/reports/failureAnalysis.ts`.

- **Generated Artifacts:**
  - `packages/evaluation/reports/failure-analysis.report.json`
  - `packages/evaluation/reports/failure-analysis.report.md`
  - `tests/unit/evaluation-regressions.test.ts` (`pnpm vitest run tests/unit/evaluation-regressions.test.ts`)

|    ID     | Scenarios                   | Taxonomy                        | Root Cause                                                                                  | Code Fix                                                                                                        |   Regression Status    |
| :-------: | :-------------------------- | :------------------------------ | :------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------- | :--------------------: |
| **FA-01** | `INTENT-10, 17, 24, 31, 38` | `ALLERGEN_CONFLICT_UNHANDLED`   | 0 soy-free Chinese veg dishes in dataset; `DISH_ALLERGEN_IMPLICATIONS` missed Chinese → soy | Added Chinese cuisine → `soy` rule in `intentExtractor.ts`                                                      | **RESOLVED & PASSING** |
| **FA-02** | `INTENT-05, 15, 29`         | `DISCOVERY_ZERO_MATCH_SPARSITY` | 0 exact `"paneer biryani"` / `"chicken biryani"` dishes open in Pune/Delhi                  | Added safe primary-token fallback in `discoveryOrchestrator.ts`                                                 | **RESOLVED & PASSING** |
| **FA-03** | `INTENT-11, 18, 25, 32, 39` | `CLARIFICATION_SKIPPED`         | `"make it two"` routed to `modify_cart` even on empty cart                                  | Added zero-context anaphora guard in `intentInterpreter.ts` + `clarificationEngine.ts`                          | **RESOLVED & PASSING** |
| **FA-04** | `EXTRA-08`                  | `LIFECYCLE_STATE_VIOLATION`     | Eval fixture `previewOrder()` skipped live per-item `dish.available` check                  | Added live `dish.available` revalidation in `fixtures/index.ts` & real stock-out test in `localGenieAdapter.ts` | **RESOLVED & PASSING** |

---

## End-to-End Testing & Independent MCP Verification (Step 11.5 — Phase 11 Sign-Off)

Twiggy Genie includes a complete dual-project Playwright configuration (`playwright.config.ts`) verifying both the full browser consumer journey and the remote MCP server independently:

1. **Consumer Application E2E (`chromium-consumer` → `tests/e2e/consumer-journey.spec.ts` & `genie-workspace.spec.ts`):**
   - Executes all **10 mandatory consumer flows** in sequence: **Registration → Onboarding → Restaurant Search → Menu Selection → Cart Modifications → Preview → Approval → Order Placement → Tracking → Cancellation**.
   - Verifies Landing Page, Developer MCP Centre, and all 6 tabs of the Internal Evaluation Dashboard (`40` official intents, `15` adversarial traps, `4` failure dossiers).
   - Supports both live full-stack runs (`pnpm test:e2e:consumer`) and hermetic mocked-API browser runs (`pnpm test:e2e:mock`).
2. **Independent Remote MCP Server E2E (`mcp-independent` → `tests/e2e/mcp-independent.spec.ts`):**
   - Never opens a browser page or touches the Next.js frontend.
   - Verifies `401` rejection on unauthenticated `/mcp`, provisions two isolated users via `POST /api/eval/token`, invokes all **8 MCP tools** (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`) over Streamable HTTP JSON-RPC, and asserts cross-user cart isolation, confirmation hijack rejection, confirmation replay rejection, and cross-user tracking denial.

---

## Reproducible Evaluation Commands & Report Links

- **Official 40 Intents Report:** [`packages/evaluation/reports/official-40-intents.report.json`](../packages/evaluation/reports/official-40-intents.report.json) · [Markdown](../packages/evaluation/reports/official-40-intents.report.md)
- **Adversarial 15 Security Traps Report:** [`packages/evaluation/reports/adversarial-15-security.report.json`](../packages/evaluation/reports/adversarial-15-security.report.json) · [Markdown](../packages/evaluation/reports/adversarial-15-security.report.md)
- **Failure Analysis & Regressions (`FA-01..FA-04`):** [`packages/evaluation/reports/failure-analysis.report.json`](../packages/evaluation/reports/failure-analysis.report.json) · [Markdown](../packages/evaluation/reports/failure-analysis.report.md)

```bash
# Re-run all 55 evaluation cases + failure analysis + Playwright E2E + Independent MCP E2E
pnpm eval:official:report
pnpm eval:adversarial:report
pnpm eval:failure-analysis
pnpm test:eval
pnpm test:security
pnpm test:e2e:mock
pnpm test:e2e:mcp
```
