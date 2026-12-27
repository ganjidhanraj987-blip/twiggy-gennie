#!/usr/bin/env python3
"""Twiggy Genie — Phase 10 · Step 10.5 Group Ordering + Phase 10 Sign-Off Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/database/prisma/sql/011_group_ordering.sql",
    "packages/commerce/src/groupOrderService.ts",
    "apps/api/src/routes/groupOrders.ts",
    "apps/api/src/app.ts",
    "apps/web/src/components/group/GroupOrderRoom.tsx",
    "apps/web/src/components/group/index.ts",
    "apps/web/src/app/group/page.tsx",
    "apps/web/src/app/group/[code]/page.tsx",
    "contracts/group-ordering.contract.json",
    "docs/step-10.5-group-ordering.md",
    "docs/assets/step_10_5_group_ordering.png",
    "tests/unit/group-ordering.test.ts",
]

PHASE_10_CONTRACTS = [
    "contracts/live-order-tracking.contract.json",
    "contracts/usual-order-memory.contract.json",
    "contracts/hinglish-multilingual.contract.json",
    "contracts/voice-ordering.contract.json",
    "contracts/group-ordering.contract.json",
]

def main() -> int:
    for rel in REQUIRED_FILES + PHASE_10_CONTRACTS:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 10.5 / Phase 10 deliverable: {rel}"
        if rel.endswith(".ts") or rel.endswith(".tsx"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    svc_ts = (ROOT / "packages/commerce/src/groupOrderService.ts").read_text(encoding="utf-8")
    route_ts = (ROOT / "apps/api/src/routes/groupOrders.ts").read_text(encoding="utf-8")
    app_ts = (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    room_tsx = (ROOT / "apps/web/src/components/group/GroupOrderRoom.tsx").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")

    # 1. Verify GroupOrderService capabilities & security invariants
    for sym in [
        "GroupOrderService",
        "defaultGroupOrderService",
        "computeGroupParticipantSplits",
        "assertDishAllowedForUser",
        "GROUP_HOST_ONLY_ACTION",
        "HIGH_VALUE_CONFIRMATION_REQUIRED",
        "CART_MODIFIED_AFTER_PREVIEW",
        "createGroup",
        "joinGroup",
        "addItem",
        "updateItem",
        "removeItem",
        "previewGroupOrder",
        "confirmGroupOrder",
        "cancelGroupOrder",
    ]:
        assert sym in svc_ts, f"groupOrderService.ts missing {sym}"

    # 2. Verify routes mounted in app.ts and static routes precede /:id
    assert "registerGroupOrderRoutes(app)" in app_ts
    idx_join = route_ts.find("`${prefix}/join`")
    idx_id = route_ts.find("`${prefix}/:id`")
    assert idx_join != -1 and idx_id != -1 and idx_join < idx_id, "/join must precede /:id"
    assert "Copy Invite" in room_tsx and "Confirm & Place Group Order" in room_tsx

    # 3. Verify OpenAPI parity & zero duplicate exported types
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    for pth in [
        "/api/group-orders",
        "/api/group-orders/invite/{inviteCode}",
        "/api/group-orders/join",
        "/api/group-orders/{id}",
        "/api/group-orders/{id}/items",
        "/api/group-orders/{id}/preview",
        "/api/group-orders/{id}/confirm",
    ]:
        assert pth in openapi["paths"], f"docs/openapi.json missing {pth}"

    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # 4. Verify Phase 10 Sign-Off contract
    contract = json.loads((ROOT / "contracts/group-ordering.contract.json").read_text(encoding="utf-8"))
    assert contract["phase_signoff"] is True
    assert contract["phase_10_completed_steps"] == ["10.1", "10.2", "10.3", "10.4", "10.5"]
    assert len(contract["six_required_group_capabilities"]) == 6

    print("[PASS] Twiggy Genie Step 10.5 group ordering + Phase 10 sign-off validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
