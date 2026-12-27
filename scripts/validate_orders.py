#!/usr/bin/env python3
"""Twiggy Genie — Step 5.5 Order Service Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/commerce/src/orderStateMachine.ts",
    "packages/commerce/src/orderService.ts",
    "apps/api/src/routes/orders.ts",
    "apps/api/src/app.ts",
    "apps/mcp-server/src/registerMcpRoute.ts",
    "apps/web/src/components/commerce/CheckoutPreview.tsx",
    "apps/web/src/components/orders/OrderStatusBadge.tsx",
    "apps/web/src/components/orders/OrderTimeline.tsx",
    "apps/web/src/components/orders/OrderHistoryList.tsx",
    "contracts/orders.contract.json",
    "docs/step-5.5-order-service.md",
    "docs/assets/step_5_5_order_service.png",
    "tests/unit/order-service.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 5.5 deliverable: {rel}"

    svc = (ROOT / "packages/commerce/src/orderService.ts").read_text(encoding="utf-8")
    fsm = (ROOT / "packages/commerce/src/orderStateMachine.ts").read_text(encoding="utf-8")
    route = (ROOT / "apps/api/src/routes/orders.ts").read_text(encoding="utf-8")
    app_src = (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    mcp_src = (ROOT / "apps/mcp-server/src/registerMcpRoute.ts").read_text(encoding="utf-8")
    web_api = (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")

    for tok in ["previewOrder", "placeOrder", "getOrderById", "listUserOrders", "updateOrderStatus", "cancelOrder", "verifyConfirmationRecord", "withSerializableTransaction", "isUniqueConstraintError"]:
        assert tok in svc, f"orderService.ts missing {tok}"
    for tok in ["canTransitionOrderStatus", "isOrderCancellable", "assertValidOrderTransition", "deriveSimulatedOrderStatus"]:
        assert tok in fsm, f"orderStateMachine.ts missing {tok}"
    assert "registerOrderRoutes(app)" in app_src
    assert '"/api/orders"' in route and "/preview" in route and "/cancel" in route
    for mcp_call in ["previewOrder(authUser.userId", "placeOrder(authUser.userId", "getOrderById(authUser.userId", "cancelOrder(authUser.userId"]:
        assert mcp_call in mcp_src, f"MCP missing live wire: {mcp_call}"
    assert "ordersApi" in web_api
    json.loads((ROOT / "contracts/orders.contract.json").read_text(encoding="utf-8"))

    print("[PASS] Twiggy Genie Step 5.5 order service validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
