#!/usr/bin/env python3
"""Twiggy Genie — Step 6.4 Three-Concept Budget Protection Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/policy-engine/src/validators/budget.ts",
    "packages/policy-engine/src/validators/orderConstraints.ts",
    "packages/policy-engine/src/engine.ts",
    "packages/commerce/src/cartService.ts",
    "packages/commerce/src/orderService.ts",
    "apps/mcp-server/src/registerMcpRoute.ts",
    "packages/database/prisma/sql/004_budget_protection.sql",
    "apps/api/src/routes/policy.ts",
    "apps/web/src/components/safety/BudgetGuardrailMeter.tsx",
    "apps/web/src/components/safety/HighValueConfirmationModal.tsx",
    "contracts/budget-protection.contract.json",
    "docs/step-6.4-budget-protection.md",
    "docs/assets/step_6_4_budget_protection.png",
    "tests/unit/budget-protection.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 6.4 deliverable: {rel}"

    budget_ts = (ROOT / "packages/policy-engine/src/validators/budget.ts").read_text(encoding="utf-8")
    for sym in [
        "validateBudget",
        "computeMaxSubtotalForBudget",
        "DEFAULT_PROFILE_BUDGET",
        "REQUESTED_SESSION_BUDGET",
        "HARD_HIGH_VALUE_THRESHOLD",
        "budgetOverrideConfirmed",
        "highValueConfirmationPrompt",
        "HIGH_VALUE_RENEWED_CONFIRMATION_REQUIRED",
        "REQUESTED_BUDGET_EXCEEDED",
    ]:
        assert sym in budget_ts, f"budget.ts missing {sym}"

    # Verify strict request budget enforcement in orderConstraints, cartService, orderService & MCP preview_order
    oc_ts = (ROOT / "packages/policy-engine/src/validators/orderConstraints.ts").read_text(encoding="utf-8")
    cart_ts = (ROOT / "packages/commerce/src/cartService.ts").read_text(encoding="utf-8")
    order_ts = (ROOT / "packages/commerce/src/orderService.ts").read_text(encoding="utf-8")
    mcp_ts = (ROOT / "apps/mcp-server/src/registerMcpRoute.ts").read_text(encoding="utf-8")
    assert "enforceStrictRequestBudget" in oc_ts and "budgetOverrideConfirmed" in oc_ts
    assert "budgetOverrideConfirmed" in cart_ts and "strictRequestBudget" in cart_ts
    assert "budgetOverrideConfirmed" in order_ts and "strictRequestBudget" in order_ts
    assert "previewOrder(authUser.userId, args" in mcp_ts

    # Verify PostgreSQL CHECK invariants
    sql = (ROOT / "packages/database/prisma/sql/004_budget_protection.sql").read_text(encoding="utf-8")
    for chk in [
        "chk_user_profiles_default_budget_bounds",
        "chk_confirmations_high_value_threshold_sync",
        "chk_confirmations_high_value_timestamp_valid",
        "chk_confirmations_total_arithmetic",
        "idx_order_confirmations_high_value_pending",
    ]:
        assert chk in sql, f"004_budget_protection.sql missing {chk}"

    # Verify REST routes & OpenAPI parity
    policy_route = (ROOT / "apps/api/src/routes/policy.ts").read_text(encoding="utf-8")
    assert "/budget/rules" in policy_route and "/budget/evaluate" in policy_route

    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    for p, m, op_id in [
        ("/api/policy/budget/rules", "get", "getBudgetRules"),
        ("/api/policy/budget/evaluate", "post", "evaluateBudgetGuardrails"),
    ]:
        assert openapi["paths"][p][m]["operationId"] == op_id, f"OpenAPI mismatch for {p}"

    # Verify zero duplicate exported types in schemas.ts
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # Verify contract threshold & concepts
    contract = json.loads((ROOT / "contracts/budget-protection.contract.json").read_text(encoding="utf-8"))
    assert contract["high_value_threshold_inr"] == 2000
    assert len(contract["three_budget_concepts"]) == 3
    assert contract["never_silently_exceed_requested_budget"] is True

    print("[PASS] Twiggy Genie Step 6.4 budget protection validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
