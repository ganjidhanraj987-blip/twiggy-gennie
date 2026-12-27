#!/usr/bin/env python3
"""Twiggy Genie — Step 6.1 Central Policy Engine Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/policy-engine/src/types.ts",
    "packages/policy-engine/src/validators/dietary.ts",
    "packages/policy-engine/src/validators/allergens.ts",
    "packages/policy-engine/src/validators/budget.ts",
    "packages/policy-engine/src/validators/availability.ts",
    "packages/policy-engine/src/validators/orderConstraints.ts",
    "packages/policy-engine/src/sanitizers/promptInjection.ts",
    "packages/policy-engine/src/engine.ts",
    "packages/policy-engine/src/index.ts",
    "apps/api/src/routes/policy.ts",
    "apps/web/src/components/safety/PolicyDecisionBanner.tsx",
    "apps/web/src/components/safety/SafetyGuardrailsBadge.tsx",
    "apps/web/src/components/safety/PolicyAuditInspector.tsx",
    "contracts/policy-engine.contract.json",
    "docs/SECURITY.md",
    "docs/step-6.1-central-policy-engine.md",
    "docs/assets/step_6_1_central_policy_engine.png",
    "tests/unit/central-policy-engine.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 6.1 deliverable: {rel}"

    combined = "\n".join(
        p.read_text(encoding="utf-8") for p in (ROOT / "packages/policy-engine/src").rglob("*.ts")
    )
    for fn in [
        "validateDietaryCompatibility",
        "validateAllergens",
        "validateBudget",
        "validateRestaurantAvailability",
        "validateDishAvailability",
        "validateOrderConstraints",
        "detectUntrustedPromptInjection",
        "sanitizeUntrustedDescription",
        "PolicyEngine",
        "POLICY_ALLERGEN_DATA_MISSING",
    ]:
        assert fn in combined, f"packages/policy-engine missing {fn}"

    assert "registerPolicyRoutes(app)" in (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    assert "policyApi" in (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")
    contract = json.loads((ROOT / "contracts/policy-engine.contract.json").read_text(encoding="utf-8"))
    assert len(contract["required_validators"]) == 6

    print("[PASS] Twiggy Genie Step 6.1 central policy engine validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
