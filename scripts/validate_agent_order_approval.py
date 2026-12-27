#!/usr/bin/env python3
"""Twiggy Genie — Phase 08 · Step 8.6 Order Approval Workflow Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/agent/src/orchestrator/orderApprovalWorkflow.ts",
    "packages/agent/src/orchestrator/confirmationManager.ts",
    "packages/agent/src/orchestrator/orchestrator.ts",
    "apps/api/src/routes/genie.ts",
    "apps/web/src/components/ai/OrderApprovalCard.tsx",
    "contracts/agent-order-approval.contract.json",
    "docs/step-8.6-order-approval-workflow.md",
    "docs/assets/step_8_6_order_approval_workflow.png",
    "tests/unit/agent-order-approval.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 8.6 deliverable: {rel}"

    wf_ts = (ROOT / "packages/agent/src/orchestrator/orderApprovalWorkflow.ts").read_text(encoding="utf-8")
    cm_ts = (ROOT / "packages/agent/src/orchestrator/confirmationManager.ts").read_text(encoding="utf-8")
    orch_ts = (ROOT / "packages/agent/src/orchestrator/orchestrator.ts").read_text(encoding="utf-8")
    route_ts = (ROOT / "apps/api/src/routes/genie.ts").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")

    # 1. Verify all core symbols, 10 checklist items & zero  control characters
    for sym in [
        "classifyApprovalReply",
        "buildOrderApprovalPacket",
        "formatOrderApprovalPresentation",
        "prepareOrderApproval",
        "executeApprovedOrderPlacement",
        "AMBIGUOUS_NOT_APPROVAL",
        "EXPLICIT_DECLINE",
        "EXPLICIT_APPROVE",
        "EXPLICIT_HIGH_VALUE_APPROVE",
        "revokeConfirmation",
        "cartCompleted",
        "showsUnitPrices",
        "showsDietaryInfo",
        "requiresExplicitApprovalAndValidConfirmation",
    ]:
        assert sym in wf_ts, f"orderApprovalWorkflow.ts missing {sym}"

    assert chr(8) not in wf_ts
    assert "prepareOrderApproval(" in cm_ts and "executeApprovedOrderPlacement(" in cm_ts
    assert "approvalPacket" in orch_ts
    assert "/approval/prepare" in route_ts and "/approval/confirm" in route_ts
    assert "prepareApproval(" in (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")

    # 2. Verify OpenAPI parity
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert openapi["paths"]["/api/genie/approval/prepare"]["post"]["operationId"] == "prepareGenieOrderApproval"
    assert openapi["paths"]["/api/genie/approval/confirm"]["post"]["operationId"] == "confirmGenieOrderApproval"

    # 3. Verify zero duplicate exported types in schemas.ts
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # 4. Verify Step 8.6 contract JSON
    contract = json.loads((ROOT / "contracts/agent-order-approval.contract.json").read_text(encoding="utf-8"))
    assert len(contract["required_10_point_checklist"]) == 10
    assert contract["high_value_threshold_inr"] == 2000
    assert contract["never_calls_place_order_on_ambiguous_comment"] is True

    print("[PASS] Twiggy Genie Step 8.6 order approval workflow validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
