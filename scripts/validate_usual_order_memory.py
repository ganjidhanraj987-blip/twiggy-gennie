#!/usr/bin/env python3
"""Twiggy Genie — Phase 10 · Step 10.2 Preference Memory Usual-Order Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/agent/src/orchestrator/usualOrderMemory.ts",
    "packages/agent/src/orchestrator/orchestrator.ts",
    "packages/agent/src/orchestrator/types.ts",
    "apps/api/src/routes/genie.ts",
    "apps/web/src/components/ai/UsualOrderCard.tsx",
    "apps/web/src/components/genie/GenieWorkspace.tsx",
    "contracts/usual-order-memory.contract.json",
    "docs/step-10.2-preference-memory-reorder.md",
    "docs/assets/step_10_2_preference_memory_reorder.png",
    "tests/unit/usual-order-memory.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 10.2 deliverable: {rel}"
        if rel.endswith(".ts") or rel.endswith(".tsx"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    um_ts = (ROOT / "packages/agent/src/orchestrator/usualOrderMemory.ts").read_text(encoding="utf-8")
    route_ts = (ROOT / "apps/api/src/routes/genie.ts").read_text(encoding="utf-8")
    ws_tsx = (ROOT / "apps/web/src/components/genie/GenieWorkspace.tsx").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")

    # 1. Verify core functions & live PolicyEngine re-validation imports
    for sym in [
        "detectUsualOrderIntent",
        "verifyUsualOrderCandidates",
        "formatUsualOrderAssistantReply",
        "validateRestaurantAvailability",
        "validateDishAvailability",
        "validateDietaryCompatibility",
        "validateAllergens",
        "BLOCKED_BY_SAFETY_POLICY",
        "RESTAURANT_CLOSED",
        "PRICE_CHANGED",
    ]:
        assert sym in um_ts, f"usualOrderMemory.ts missing {sym}"

    # 2. Verify REST routes & frontend wiring
    assert "`${prefix}/memory/usual`" in route_ts and "`${prefix}/memory/usual/reorder`" in route_ts
    assert "UsualOrderCard" in ws_tsx and "getUsualOrders" in ws_tsx and "reorderUsual" in ws_tsx

    # 3. Verify OpenAPI parity & zero duplicate exported types
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert openapi["paths"]["/api/genie/memory/usual"]["get"]["operationId"] == "getGenieUsualOrders"
    assert openapi["paths"]["/api/genie/memory/usual/reorder"]["post"]["operationId"] == "reorderGenieUsualOrder"

    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    contract = json.loads((ROOT / "contracts/usual-order-memory.contract.json").read_text(encoding="utf-8"))
    assert contract["safety_and_freshness_invariants"]["reapplies_current_dietary_and_allergen_policy_engine_rules"] is True

    print("[PASS] Twiggy Genie Step 10.2 preference memory usual-order validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
