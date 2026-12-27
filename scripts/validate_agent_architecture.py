#!/usr/bin/env python3
"""Twiggy Genie — Phase 08 · Step 8.2 Genie Agent Architecture Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/agent/src/orchestrator/types.ts",
    "packages/agent/src/orchestrator/intentInterpreter.ts",
    "packages/agent/src/orchestrator/constraintExtractor.ts",
    "packages/agent/src/orchestrator/discoveryOrchestrator.ts",
    "packages/agent/src/orchestrator/recommendationPlanner.ts",
    "packages/agent/src/orchestrator/cartOrchestrator.ts",
    "packages/agent/src/orchestrator/confirmationManager.ts",
    "packages/agent/src/orchestrator/trackingAssistant.ts",
    "packages/agent/src/orchestrator/systemPrompt.ts",
    "packages/agent/src/orchestrator/orchestrator.ts",
    "packages/agent/src/orchestrator/index.ts",
    "apps/api/src/routes/genie.ts",
    "apps/web/src/components/ai/AgentArchitectureTrace.tsx",
    "contracts/agent-architecture.contract.json",
    "docs/step-8.2-agent-architecture.md",
    "docs/assets/step_8_2_agent_architecture.png",
    "tests/unit/agent-architecture.test.ts",
]

SEVEN_COMPONENTS = [
    "intent_interpreter",
    "constraint_extractor",
    "discovery_orchestrator",
    "recommendation_planner",
    "cart_orchestrator",
    "confirmation_manager",
    "tracking_assistant",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 8.2 deliverable: {rel}"

    orch_ts = (ROOT / "packages/agent/src/orchestrator/orchestrator.ts").read_text(encoding="utf-8")
    ce_ts = (ROOT / "packages/agent/src/orchestrator/constraintExtractor.ts").read_text(encoding="utf-8")
    route_ts = (ROOT / "apps/api/src/routes/genie.ts").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")

    # 1. Verify all 7 components wired inside single orchestrated agent
    for cid in SEVEN_COMPONENTS:
        assert f'"{cid}"' in orch_ts, f"orchestrator.ts missing component {cid}"
    assert "runGenieTurn" in orch_ts and "getGenieArchitectureSpec" in orch_ts

    # 2. Verify monotonic policy enforcement in constraintExtractor
    for fn in ["resolveEffectiveDiet", "resolveEffectiveAllergens", "computeMaxSubtotalForBudget"]:
        assert fn in ce_ts, f"constraintExtractor.ts missing {fn}"

    # 3. Verify API routes & OpenAPI parity
    assert "/architecture" in route_ts and "/orchestrate" in route_ts and "buildGenieSystemPrompt" in route_ts
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert openapi["paths"]["/api/genie/architecture"]["get"]["operationId"] == "getGenieArchitecture"
    assert openapi["paths"]["/api/genie/orchestrate"]["post"]["operationId"] == "orchestrateGenieTurn"

    # 4. Verify zero duplicate exported types in schemas.ts
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # 5. Verify Step 8.2 contract JSON
    contract = json.loads((ROOT / "contracts/agent-architecture.contract.json").read_text(encoding="utf-8"))
    assert contract["separate_autonomous_agents_required"] is False
    assert [c["id"] for c in contract["components"]] == SEVEN_COMPONENTS

    print("[PASS] Twiggy Genie Step 8.2 genie agent architecture validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
