# Twiggy Genie — Phase 11 · Step 11.4: Structured Failure Analysis & Regression Suite

## Overview

Implements Twiggy Genie's automated **8-Field Failure Analysis Pipeline** (`packages/evaluation/src/reports/failureAnalysis.ts`), records all **4 real historical evaluation failures** discovered and fixed during development (`FA-01` .. `FA-04`), locks every fix with permanent Vitest regression tests (`tests/unit/evaluation-regressions.test.ts`), and mounts an interactive **Failure Analysis** tab inside `/evaluation`.

## All 8 Mandatory Dossier Fields Enforced

1. `originalIntent` (prompt text + user profile snapshot)
2. `expectedResult` (exact expected assertions / error code)
3. `actualResult` (pre-fix failing mode, message, orderPlaced flag & failed checks)
4. `toolTrace` (exact `GenieToolTraceEntry[]` sequence)
5. `policyDecision` (decision code, `constraintViolated` & violation details)
6. `rootCause` (concrete engineering diagnosis grounded in code & dataset)
7. `fix` (summary, exact files modified & step completed)
8. `regressionTest` (permanent Vitest test file, test title, command & verified status)

## Failure-to-Regression Engineering Loop

![Step 11.4 Failure Analysis and Regression Loop](assets/step_11_4_failure_analysis.png)
