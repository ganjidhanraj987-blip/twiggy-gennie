#!/usr/bin/env python3
"""Twiggy Genie — Phase 10 · Step 10.1 Live Order Tracking (SSE) Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/commerce/src/liveOrderEventBus.ts",
    "packages/commerce/src/orderService.ts",
    "apps/api/src/routes/orders.ts",
    "apps/web/src/components/realtime/orderSseClient.ts",
    "apps/web/src/components/realtime/LiveOrderTrackingProvider.tsx",
    "apps/web/src/components/realtime/NotificationBell.tsx",
    "apps/web/src/components/realtime/index.ts",
    "apps/web/src/app/layout.tsx",
    "apps/web/src/components/layout/Header.tsx",
    "apps/web/src/app/orders/page.tsx",
    "apps/web/src/app/orders/[id]/page.tsx",
    "apps/web/src/components/genie/GenieWorkspace.tsx",
    "contracts/live-order-tracking.contract.json",
    "docs/step-10.1-live-order-tracking.md",
    "docs/assets/step_10_1_live_order_tracking.png",
    "tests/unit/live-order-tracking.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 10.1 deliverable: {rel}"
        if rel.endswith(".ts") or rel.endswith(".tsx"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    bus_ts = (ROOT / "packages/commerce/src/liveOrderEventBus.ts").read_text(encoding="utf-8")
    os_ts = (ROOT / "packages/commerce/src/orderService.ts").read_text(encoding="utf-8")
    route_ts = (ROOT / "apps/api/src/routes/orders.ts").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")

    # 1. Verify EventBus isolation & OrderService publish hooks
    for sym in ["OrderLifecycleEventBus", "liveOrderEventBus", "formatOrderSseFrame", "buildOrderTrackingSsePayload", "payload.userId !== userId"]:
        assert sym in bus_ts, f"liveOrderEventBus.ts missing {sym}"
    assert os_ts.count("liveOrderEventBus.publishOrderUpdate(") >= 5, "Expected >=5 publishOrderUpdate hooks in orderService.ts"

    # 2. Verify Fastify SSE routes & ordering (/stream registered BEFORE /:id)
    idx_stream = route_ts.find("`${prefix}/stream`")
    idx_id = route_ts.find("`${prefix}/:id`")
    assert idx_stream != -1 and idx_id != -1 and idx_stream < idx_id, "/stream must be registered BEFORE /:id"
    assert "`${prefix}/:id/stream`" in route_ts
    assert "text/event-stream" in route_ts and "reply.hijack()" in route_ts

    # 3. Verify all 4 required UI surfaces wired
    assert "connectOrderSseStream" in (ROOT / "apps/web/src/app/orders/[id]/page.tsx").read_text(encoding="utf-8")
    assert "formatLiveOrderChatNotice" in (ROOT / "apps/web/src/components/genie/GenieWorkspace.tsx").read_text(encoding="utf-8")
    assert "mergeLiveOrderUpdateIntoList" in (ROOT / "apps/web/src/app/orders/page.tsx").read_text(encoding="utf-8")
    assert "<NotificationBell" in (ROOT / "apps/web/src/components/layout/Header.tsx").read_text(encoding="utf-8")
    assert "<LiveOrderTrackingProvider>" in (ROOT / "apps/web/src/app/layout.tsx").read_text(encoding="utf-8")

    # 4. Verify OpenAPI parity & zero duplicate exported types in schemas.ts
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert openapi["paths"]["/api/orders/stream"]["get"]["operationId"] == "streamUserOrders"
    assert openapi["paths"]["/api/orders/{id}/stream"]["get"]["operationId"] == "streamOrderById"

    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    contract = json.loads((ROOT / "contracts/live-order-tracking.contract.json").read_text(encoding="utf-8"))
    assert len(contract["four_required_live_surfaces"]) == 4

    print("[PASS] Twiggy Genie Step 10.1 live order tracking (SSE) validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
