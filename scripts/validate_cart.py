#!/usr/bin/env python3
"""Twiggy Genie — Step 5.4 Cart Service Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/commerce/src/cartService.ts",
    "apps/api/src/routes/cart.ts",
    "apps/api/src/app.ts",
    "apps/mcp-server/src/registerMcpRoute.ts",
    "apps/web/src/components/commerce/CartItem.tsx",
    "apps/web/src/components/commerce/PriceSummary.tsx",
    "apps/web/src/components/commerce/LiveCartPanel.tsx",
    "apps/web/src/lib/api.ts",
    "contracts/cart.contract.json",
    "docs/step-5.4-cart-service.md",
    "docs/assets/step_5_4_cart_service.png",
    "tests/unit/cart-service.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 5.4 deliverable: {rel}"

    svc = (ROOT / "packages/commerce/src/cartService.ts").read_text(encoding="utf-8")
    route = (ROOT / "apps/api/src/routes/cart.ts").read_text(encoding="utf-8")
    app_src = (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    mcp_src = (ROOT / "apps/mcp-server/src/registerMcpRoute.ts").read_text(encoding="utf-8")
    schemas = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    web_api = (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")

    for tok in ["calculateCartTotals", "viewCart", "addCartItem", "updateCartItemQuantity", "removeCartItem", "clearCart", "validateCartForCheckout", "withSerializableTransaction", "computeCartHash", "assertDishAllowedForUser"]:
        assert tok in svc, f"cartService.ts missing {tok}"
    assert "registerCartRoutes(app)" in app_src
    assert '"/api/cart"' in route and "requireAuth" in route
    assert "addCartItem(authUser.userId" in mcp_src and "viewCart(authUser.userId)" in mcp_src
    assert "cartApi" in web_api

    exported = re.findall(r"^export type (\w+)\b", schemas, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"
    json.loads((ROOT / "contracts/cart.contract.json").read_text(encoding="utf-8"))

    print("[PASS] Twiggy Genie Step 5.4 cart service validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
