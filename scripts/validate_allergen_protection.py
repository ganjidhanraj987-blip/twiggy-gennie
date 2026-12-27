#!/usr/bin/env python3
"""Twiggy Genie — Step 6.3 Strict Allergen Protection Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/policy-engine/src/validators/allergens.ts",
    "packages/policy-engine/src/validators/orderConstraints.ts",
    "packages/policy-engine/src/engine.ts",
    "packages/commerce/src/discoveryService.ts",
    "packages/commerce/src/menuService.ts",
    "packages/commerce/src/cartService.ts",
    "packages/commerce/src/orderService.ts",
    "packages/database/prisma/sql/003_allergen_protection.sql",
    "apps/api/src/routes/policy.ts",
    "apps/web/src/components/safety/AllergenSafetyBadge.tsx",
    "apps/web/src/components/safety/AllergenProtectionCard.tsx",
    "contracts/allergen-protection.contract.json",
    "docs/step-6.3-allergen-protection.md",
    "docs/assets/step_6_3_allergen_protection.png",
    "tests/unit/allergen-protection.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 6.3 deliverable: {rel}"

    alg_ts = (ROOT / "packages/policy-engine/src/validators/allergens.ts").read_text(encoding="utf-8")
    for sym in [
        "resolveEffectiveAllergens",
        "classifyDishAllergenSafety",
        "validateAllergens",
        "auditCartAllergenCompatibility",
        "POLICY_ALLERGEN_DATA_MISSING",
        "ALLERGEN_CONFLICT",
        "NO_LISTED_ALLERGENS_UNVERIFIED",
        "failClosedOnUnverifiedEmpty",
    ]:
        assert sym in alg_ts, f"allergens.ts missing {sym}"

    # Verify additive union & unified pruning & checkout explicit error + live DB revalidation
    disc_ts = (ROOT / "packages/commerce/src/discoveryService.ts").read_text(encoding="utf-8")
    menu_ts = (ROOT / "packages/commerce/src/menuService.ts").read_text(encoding="utf-8")
    cart_ts = (ROOT / "packages/commerce/src/cartService.ts").read_text(encoding="utf-8")
    order_ts = (ROOT / "packages/commerce/src/orderService.ts").read_text(encoding="utf-8")
    assert "resolveEffectiveAllergens(" in disc_ts
    assert "resolveEffectiveAllergens(" in menu_ts
    assert "auditCartAllergenCompatibility(" in cart_ts
    assert "removedByReason" in cart_ts
    assert "explicitCode" in order_ts and "liveTxCart" in order_ts

    # Verify DB CHECK constraints & partial index
    sql = (ROOT / "packages/database/prisma/sql/003_allergen_protection.sql").read_text(encoding="utf-8")
    assert "chk_dishes_canonical_allergens" in sql
    assert "chk_dishes_has_listed_allergens_sync" in sql
    assert "idx_dishes_unverified_empty_allergens" in sql

    # Verify API routes & OpenAPI parity
    policy_route = (ROOT / "apps/api/src/routes/policy.ts").read_text(encoding="utf-8")
    assert "/allergens/catalog" in policy_route and "/allergens/check" in policy_route

    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    for p, m, op_id in [
        ("/api/policy/allergens/catalog", "get", "getAllergenCatalog"),
        ("/api/policy/allergens/check", "post", "checkAllergenSafety"),
    ]:
        assert openapi["paths"][p][m]["operationId"] == op_id, f"OpenAPI mismatch for {p}"

    # Verify zero duplicate exported types in schemas.ts
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # Verify exact 3,000-dish dataset allergen counts against contract
    dishes = json.loads((ROOT / "dataset/processed/dishes.normalized.json").read_text(encoding="utf-8"))
    contract = json.loads((ROOT / "contracts/allergen-protection.contract.json").read_text(encoding="utf-8"))
    counts = contract["dataset_verified_allergen_counts"]
    assert len(dishes) == counts["total_dishes"] == 3000
    assert sum(1 for d in dishes if len(d["allergens"]) == 0) == counts["dishes_with_no_listed_allergens_unverified"] == 875
    for alg, expected in counts["by_allergen"].items():
        actual = sum(1 for d in dishes if alg in d["allergens"])
        assert actual == expected, f"Allergen {alg} count mismatch: {actual} != {expected}"

    print("[PASS] Twiggy Genie Step 6.3 allergen protection validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
