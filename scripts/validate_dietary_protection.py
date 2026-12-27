#!/usr/bin/env python3
"""Twiggy Genie — Step 6.2 Strict Dietary Protection Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/policy-engine/src/validators/dietary.ts",
    "packages/policy-engine/src/validators/orderConstraints.ts",
    "packages/policy-engine/src/engine.ts",
    "packages/commerce/src/discoveryService.ts",
    "packages/commerce/src/menuService.ts",
    "packages/commerce/src/cartService.ts",
    "packages/database/prisma/sql/002_dietary_protection.sql",
    "apps/api/src/routes/policy.ts",
    "apps/api/src/routes/cart.ts",
    "apps/web/src/components/safety/DietaryProtectionBadge.tsx",
    "apps/web/src/components/safety/DietaryPolicyMatrixCard.tsx",
    "contracts/dietary-protection.contract.json",
    "docs/step-6.2-dietary-protection.md",
    "docs/assets/step_6_2_dietary_protection.png",
    "tests/unit/dietary-protection.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 6.2 deliverable: {rel}"

    dietary_ts = (ROOT / "packages/policy-engine/src/validators/dietary.ts").read_text(encoding="utf-8")
    for sym in [
        "DIETARY_POLICY_MATRIX",
        "resolveEffectiveDiet",
        "validateDietaryCompatibility",
        "auditCartDietaryCompatibility",
        "classifyDishDietaryEligibility",
        "JAIN_CERTIFICATION_REQUIRED",
        "EGG_BLOCKED_FOR_VEG",
        "NONVEG_BLOCKED_FOR_EGGETARIAN",
        "HIDDEN_EGG_IN_VEG_CONFLICT",
        "DIETARY_METADATA_CONFLICT",
    ]:
        assert sym in dietary_ts, f"dietary.ts missing {sym}"

    # Verify anti-relaxation wiring in discovery & menu services
    disc_ts = (ROOT / "packages/commerce/src/discoveryService.ts").read_text(encoding="utf-8")
    menu_ts = (ROOT / "packages/commerce/src/menuService.ts").read_text(encoding="utf-8")
    cart_ts = (ROOT / "packages/commerce/src/cartService.ts").read_text(encoding="utf-8")
    assert "resolveEffectiveDiet(" in disc_ts, "discoveryService.ts must use resolveEffectiveDiet()"
    assert "resolveEffectiveDiet(" in menu_ts, "menuService.ts must use resolveEffectiveDiet()"
    assert "pruneIncompatibleCartItems" in cart_ts and "auditCartDietaryCompatibility" in cart_ts
    assert cart_ts.count("assertDishAllowedForUser(") >= 2, "updateCartItemQuantity must call assertDishAllowedForUser()"

    # Verify DB CHECK constraints & partial indexes
    sql = (ROOT / "packages/database/prisma/sql/002_dietary_protection.sql").read_text(encoding="utf-8")
    assert "chk_dishes_jain_requires_veg" in sql
    assert "chk_dishes_veg_no_egg_allergen" in sql
    assert "idx_dishes_jain_certified_available" in sql

    # Verify API routes & OpenAPI parity
    policy_route = (ROOT / "apps/api/src/routes/policy.ts").read_text(encoding="utf-8")
    cart_route = (ROOT / "apps/api/src/routes/cart.ts").read_text(encoding="utf-8")
    assert "/dietary/matrix" in policy_route and "/dietary/check" in policy_route
    assert "/prune-incompatible" in cart_route

    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    for p, m, op_id in [
        ("/api/policy/dietary/matrix", "get", "getDietaryMatrix"),
        ("/api/policy/dietary/check", "post", "checkDietaryCompatibility"),
        ("/api/cart/prune-incompatible", "post", "pruneIncompatibleCartItems"),
    ]:
        assert openapi["paths"][p][m]["operationId"] == op_id, f"OpenAPI mismatch for {p}"

    # Verify zero duplicate exported types in schemas.ts
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # Verify exact 3,000-dish dataset dietary distribution against contract
    dishes = json.loads((ROOT / "dataset/processed/dishes.normalized.json").read_text(encoding="utf-8"))
    contract = json.loads((ROOT / "contracts/dietary-protection.contract.json").read_text(encoding="utf-8"))
    counts = contract["dataset_verified_eligibility_counts"]
    assert len(dishes) == counts["total_dishes"] == 3000
    assert sum(1 for d in dishes if d["vegType"] == "veg" and d["jainFriendly"]) == counts["jain"] == 768
    assert sum(1 for d in dishes if d["vegType"] == "veg") == counts["veg"] == 2032
    assert sum(1 for d in dishes if d["vegType"] in ("veg", "egg")) == counts["eggetarian"] == 2225
    assert sum(1 for d in dishes if d["vegType"] == "veg" and not d["jainFriendly"]) == counts["generic_veg_blocked_for_jain"] == 1264

    print("[PASS] Twiggy Genie Step 6.2 dietary protection validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
