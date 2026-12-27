#!/usr/bin/env python3
"""Twiggy Genie — Chat 3 Flagship Genie Workspace Redesign & Weather/Time Contextual Bonus Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/commerce/src/contextualDiscoveryService.ts",
    "apps/web/src/components/genie/interactionStateMachine.ts",
    "apps/web/src/components/genie/GenieStateProgressBar.tsx",
    "apps/web/src/components/genie/GenieRecommendationStrip.tsx",
    "apps/web/src/components/ai/ChatMessage.tsx",
    "apps/web/src/components/discovery/ContextualCravingsBar.tsx",
    "contracts/genie-contextual-bonus.contract.json",
    "docs/chat-3-genie-redesign-and-contextual-bonus.md",
    "docs/assets/chat_3_genie_redesign_contextual_bonus.png",
    "tests/unit/genie-contextual-bonus.test.ts",
]

TWELVE_STATES = [
    "WELCOME",
    "UNDERSTANDING_REQUEST",
    "EXTRACTING_CONSTRAINTS",
    "CLARIFICATION_REQUIRED",
    "SEARCHING",
    "RECOMMENDATIONS_READY",
    "CART_UPDATING",
    "POLICY_VALIDATION",
    "ORDER_PREVIEW",
    "AWAITING_USER_APPROVAL",
    "ORDER_PLACED",
    "TRACKING",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Chat 3 deliverable: {rel}"
        if rel.endswith((".ts", ".tsx", ".json")):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \\x08 in {rel}"

    # 1. Verify all 12 explicit Genie interaction states exist in interactionStateMachine.ts
    sm = (ROOT / "apps/web/src/components/genie/interactionStateMachine.ts").read_text(encoding="utf-8")
    for st in TWELVE_STATES:
        assert f'"{st}"' in sm, f"interactionStateMachine.ts missing state {st}"

    # 2. Verify GenieRecommendationStrip EatEasy/BiteBerry upgrades & ChatMessage custom avatars
    strip = (ROOT / "apps/web/src/components/genie/GenieRecommendationStrip.tsx").read_text(encoding="utf-8")
    for tok in ["Ask for new proposals", "<TwiggyImage", "resolveDishImage", "Grid view", "List view"]:
        assert tok in strip, f"GenieRecommendationStrip.tsx missing {tok}"
    cm = (ROOT / "apps/web/src/components/ai/ChatMessage.tsx").read_text(encoding="utf-8")
    assert "resolveAvatar" in cm and "<TwiggyImage" in cm

    # 3. Verify GenieWorkspace mounts GenieStateProgressBar, ContextualCravingsBar & onAskNewProposals
    ws = (ROOT / "apps/web/src/components/genie/GenieWorkspace.tsx").read_text(encoding="utf-8")
    for tok in ["<GenieStateProgressBar", "<ContextualCravingsBar", "onAskNewProposals", "resolveGenieInteractionState"]:
        assert tok in ws, f"GenieWorkspace.tsx missing {tok}"

    # 4. Verify contextual routes ordering (/contextual registered BEFORE /:id) & PolicyEngine enforcement
    rr = (ROOT / "apps/api/src/routes/restaurants.ts").read_text(encoding="utf-8")
    idx_ctx = rr.find("`${prefix}/contextual`")
    idx_id = rr.find("`${prefix}/:id`")
    assert idx_ctx != -1 and idx_id != -1 and idx_ctx < idx_id, "/contextual must be registered BEFORE /:id"

    gr = (ROOT / "apps/api/src/routes/genie.ts").read_text(encoding="utf-8")
    assert "`${prefix}/contextual`" in gr

    svc = (ROOT / "packages/commerce/src/contextualDiscoveryService.ts").read_text(encoding="utf-8")
    for sym in ["validateDietaryCompatibility", "validateAllergens", "validateRestaurantAvailability", "validateDishAvailability"]:
        assert sym in svc, f"contextualDiscoveryService.ts missing PolicyEngine check {sym}"

    # 5. Verify Home page mounts ContextualCravingsBar & OpenAPI has 74 operations
    home = (ROOT / "apps/web/src/app/page.tsx").read_text(encoding="utf-8")
    assert "<ContextualCravingsBar" in home
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert "/api/restaurants/contextual" in openapi["paths"] and "/api/genie/contextual" in openapi["paths"]

    contract = json.loads((ROOT / "contracts/genie-contextual-bonus.contract.json").read_text(encoding="utf-8"))
    assert len(contract["twelve_genie_interaction_states"]) == 12
    assert contract["openapi_operations_total"] == 74

    print("[PASS] Twiggy Genie Chat 3 flagship Genie redesign & Weather/Time contextual bonus validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
