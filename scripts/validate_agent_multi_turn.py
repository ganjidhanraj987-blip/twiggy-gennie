#!/usr/bin/env python3
"""Twiggy Genie — Phase 08 · Step 8.4 Multi-Turn Intelligence Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/agent/src/orchestrator/multiTurnContext.ts",
    "packages/agent/src/orchestrator/discoveryOrchestrator.ts",
    "packages/agent/src/orchestrator/orchestrator.ts",
    "packages/agent/src/orchestrator/types.ts",
    "apps/api/src/routes/genie.ts",
    "apps/web/src/components/ai/MultiTurnContextBar.tsx",
    "contracts/agent-multi-turn.contract.json",
    "docs/step-8.4-multi-turn-intelligence.md",
    "docs/assets/step_8_4_multi_turn_intelligence.png",
    "tests/unit/agent-multi-turn.test.ts",
]

REQUIRED_FOLLOW_UPS = [
    "UPDATE_QUANTITY",
    "REMOVE_CATEGORY_OR_DISH",
    "REPLACE_DISH",
    "ADJUST_SPICE",
    "CHANGE_RESTAURANT",
    "REVALIDATE_BUDGET",
    "TRACK_ACTIVE_ORDER",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 8.4 deliverable: {rel}"

    mt_ts = (ROOT / "packages/agent/src/orchestrator/multiTurnContext.ts").read_text(encoding="utf-8")
    disc_ts = (ROOT / "packages/agent/src/orchestrator/discoveryOrchestrator.ts").read_text(encoding="utf-8")
    orch_ts = (ROOT / "packages/agent/src/orchestrator/orchestrator.ts").read_text(encoding="utf-8")
    route_ts = (ROOT / "apps/api/src/routes/genie.ts").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    test_ts = (ROOT / "tests/unit/agent-multi-turn.test.ts").read_text(encoding="utf-8")

    # 1. Verify all 7 multi-turn follow-up types & core functions
    for ft in REQUIRED_FOLLOW_UPS:
        assert f'"{ft}"' in mt_ts, f"multiTurnContext.ts missing {ft}"
        assert ft in test_ts, f"agent-multi-turn.test.ts missing coverage for {ft}"

    for sym in ["createInitialConversationState", "resolveReferencedCartItem", "extractReplacedTerm", "resolveMultiTurnContext", "updateConversationState"]:
        assert sym in mt_ts, f"multiTurnContext.ts missing {sym}"

    assert "excludedRestaurantIds" in disc_ts and "excludedDishKeywords" in disc_ts
    assert "resolveMultiTurnContext(" in orch_ts and "updateConversationState(" in orch_ts

    # 2. Verify persistent conversation CRUD routes & OpenAPI parity
    assert "/conversations" in route_ts and "/conversations/:id" in route_ts
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert openapi["paths"]["/api/genie/conversations"]["post"]["operationId"] == "createGenieConversation"
    assert openapi["paths"]["/api/genie/conversations"]["get"]["operationId"] == "listGenieConversations"
    assert openapi["paths"]["/api/genie/conversations/{id}"]["get"]["operationId"] == "getGenieConversationById"

    # 3. Verify zero duplicate exported types in schemas.ts & zero  chars
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"
    assert chr(8) not in mt_ts

    # 4. Verify contract JSON
    contract = json.loads((ROOT / "contracts/agent-multi-turn.contract.json").read_text(encoding="utf-8"))
    assert len(contract["mandatory_roadmap_examples_verified"]) == 7

    print("[PASS] Twiggy Genie Step 8.4 multi-turn intelligence validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
