#!/usr/bin/env python3
"""Twiggy Genie — Phase 09 · Step 9.6 Cart & Checkout UX + Phase 09 Sign-Off Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "apps/web/src/components/checkout/checkoutFlow.ts",
    "apps/web/src/components/checkout/CheckoutStepper.tsx",
    "apps/web/src/components/checkout/DeliveryAddressSelector.tsx",
    "apps/web/src/components/checkout/OrderSuccessCard.tsx",
    "apps/web/src/components/checkout/CheckoutFlowShell.tsx",
    "apps/web/src/components/checkout/index.ts",
    "apps/web/src/app/cart/page.tsx",
    "apps/web/src/app/checkout/page.tsx",
    "contracts/cart-checkout-ux.contract.json",
    "docs/step-9.6-cart-checkout-ux.md",
    "docs/assets/step_9_6_cart_checkout_ux.png",
    "tests/unit/cart-checkout-ux.test.ts",
]

PHASE_09_CONTRACTS = [
    "contracts/design-system.contract.json",
    "contracts/component-architecture.contract.json",
    "contracts/page-inventory.contract.json",
    "contracts/genie-workspace.contract.json",
    "contracts/food-discovery-ux.contract.json",
    "contracts/cart-checkout-ux.contract.json",
]

def main() -> int:
    for rel in REQUIRED_FILES + PHASE_09_CONTRACTS:
        assert (ROOT / rel).exists(), f"Missing Step 9.6 / Phase 09 deliverable: {rel}"

    # 1. Global hygiene check: ZERO accidental  control characters across entire apps/web
    for ext in ("*.ts", "*.tsx"):
        for p in (ROOT / "apps/web/src").rglob(ext):
            assert chr(8) not in p.read_text(encoding="utf-8"), (
                f"Control character \x08 found in {p.relative_to(ROOT)}"
            )

    flow_ts = (ROOT / "apps/web/src/components/checkout/checkoutFlow.ts").read_text(encoding="utf-8")
    shell_tsx = (ROOT / "apps/web/src/components/checkout/CheckoutFlowShell.tsx").read_text(encoding="utf-8")
    cart_tsx = (ROOT / "apps/web/src/app/cart/page.tsx").read_text(encoding="utf-8")
    checkout_tsx = (ROOT / "apps/web/src/app/checkout/page.tsx").read_text(encoding="utf-8")

    # 2. Verify all 7 checkout stages & server-preview verification guard
    for st in [
        "cart_review",
        "item_validation",
        "delivery_details",
        "price_summary",
        "confirmation_preview",
        "user_approval",
        "order_success",
        "verifyServerOrderPreview",
        "resolveActiveCheckoutStage",
    ]:
        assert st in flow_ts, f"checkoutFlow.ts missing {st}"

    for tok in [
        "CheckoutStepper",
        "DeliveryAddressSelector",
        "OrderSuccessCard",
        "ConfirmationTokenTimerCard",
        "HighValueConfirmationModal",
        "BudgetGuardrailMeter",
        "CheckoutPreview",
        "cartApi.validate()",
        "cartApi.pruneIncompatible()",
        "ordersApi.preview(",
        "ordersApi.place(",
        "ordersApi.revokeConfirmation(",
        "verifyServerOrderPreview(",
    ]:
        assert tok in shell_tsx, f"CheckoutFlowShell.tsx missing {tok}"

    assert "<CheckoutFlowShell" in checkout_tsx
    assert "cartApi.pruneIncompatible()" in cart_tsx and "CheckoutStepper" in cart_tsx

    # 3. Verify frontend API signature alignment across web pages
    for rel in [
        "apps/web/src/app/cart/page.tsx",
        "apps/web/src/components/checkout/CheckoutFlowShell.tsx",
        "apps/web/src/components/genie/GenieWorkspace.tsx",
        "apps/web/src/components/genie/GenieRightPanel.tsx",
        "apps/web/src/app/orders/page.tsx",
        "apps/web/src/app/orders/[id]/page.tsx",
    ]:
        txt = (ROOT / rel).read_text(encoding="utf-8")
        assert not re.search(r"cartApi\.updateItem\([^,]+,\s*quantity\s*\)", txt), f"Signature bug in {rel}"
        assert not re.search(r"\.list\(\s*1\s*,", txt), f"ordersApi.list signature bug in {rel}"
        if "ConfirmationTokenTimerCard" in txt:
            assert "onRefresh={" not in txt, f"ConfirmationTokenTimerCard prop bug in {rel}"

    # 4. Verify Phase 09 Sign-Off contract
    contract = json.loads((ROOT / "contracts/cart-checkout-ux.contract.json").read_text(encoding="utf-8"))
    assert contract["phase_signoff"] is True
    assert len(contract["checkout_stages"]) == 7
    assert contract["phase_09_completed_steps"] == ["9.1", "9.2", "9.3", "9.4", "9.5", "9.6"]
    assert contract["server_preview_invariants"]["displays_actual_server_generated_preview_only"] is True

    print("[PASS] Twiggy Genie Step 9.6 cart & checkout UX + Phase 09 sign-off validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
