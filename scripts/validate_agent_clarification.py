#!/usr/bin/env python3
"""Twiggy Genie — Phase 08 · Step 8.5 Clarification Engine Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/agent/src/orchestrator/clarificationEngine.ts",
    "packages/agent/src/orchestrator/orchestrator.ts",
    "packages/agent/src/orchestrator/index.ts",
    "apps/api/src/routes/genie.ts",
    "apps/web/src/components/ai/ClarificationPromptCard.tsx",
    "contracts/agent-clarification-engine.contract.json",
    "docs/step-8.5-clarification-engine.md",
    "docs/assets/step_8_5_clarification_engine.png",
    "tests/unit/agent-clarification-engine.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 8.5 deliverable: {rel}"

    ce_ts = (ROOT / "packages/agent/src/orchestrator/clarificationEngine.ts").read_text(encoding="utf-8")
    orch_ts = (ROOT / "packages/agent/src/orchestrator/orchestrator.ts").read_text(encoding="utf-8")
    route_ts = (ROOT / "apps/api/src/routes/genie.ts").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")

    # 1. Verify core symbols, exact roadmap question & zero backspace chars
    for sym in [
        "EVALUATOR_Q2_ASK_VS_ACT_GUIDE",
        "enforceSingleClarificationQuestion",
        "evaluateClarificationNeed",
        "Would you prefer a Jain meal or a regular vegetarian meal?",
        "DIETARY_JAIN_VS_VEG_AMBIGUITY",
        "UNDERSPECIFIED_REQUEST",
        "MISSING_ORDER_ID",
        "MISSING_CART_REFERENCE",
        "RESTAURANT_SWITCH_CONFLICT",
        "DISH_SAFETY_ALTERNATIVE_CHOICE",
    ]:
        assert sym in ce_ts, f"clarificationEngine.ts missing {sym}"

    assert chr(8) not in ce_ts
    assert "evaluateClarificationNeed(" in orch_ts
    assert "clarificationDecision" in orch_ts
    assert "/clarify" in route_ts and "handleEvaluateClarification" in route_ts
    assert "evaluateClarification(" in (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")

    # 2. Verify OpenAPI parity
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert openapi["paths"]["/api/genie/clarify"]["post"]["operationId"] == "evaluateGenieClarification"

    # 3. Verify zero duplicate exported types in schemas.ts
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # 4. Verify contract JSON
    contract = json.loads((ROOT / "contracts/agent-clarification-engine.contract.json").read_text(encoding="utf-8"))
    assert contract["max_questions_per_turn"] == 1
    assert contract["never_ask_unnecessary_questions"] is True
    assert contract["evaluator_walkthrough_q2_addressed"] is True

    print("[PASS] Twiggy Genie Step 8.5 clarification engine validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
