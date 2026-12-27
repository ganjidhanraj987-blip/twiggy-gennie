#!/usr/bin/env python3
"""Twiggy Genie — Chat 2 Customer Commerce UI Redesign Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "apps/web/src/app/page.tsx",
    "apps/web/src/app/restaurants/page.tsx",
    "apps/web/src/app/restaurants/[id]/page.tsx",
    "apps/web/src/app/cart/page.tsx",
    "apps/web/src/app/orders/page.tsx",
    "apps/web/src/app/orders/[id]/page.tsx",
    "apps/web/src/components/profile/ProfileSettingsShell.tsx",
    "contracts/customer-commerce-redesign.contract.json",
    "docs/chat-2-customer-commerce-redesign.md",
    "docs/assets/chat_2_customer_commerce_redesign.png",
    "tests/unit/customer-commerce-redesign.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Chat 2 deliverable: {rel}"
        if rel.endswith((".ts", ".tsx", ".json")):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \\x08 in {rel}"

    # 1. Home page (Aahaaram + Gastronomie)
    home = (ROOT / "apps/web/src/app/page.tsx").read_text(encoding="utf-8")
    for tok in ["HERO_MOSAIC_DISHES", "FEATURED_GOURMET_DISHES", "resolveHeroImage", "<TwiggyImage", "Your food. Your preferences."]:
        assert tok in home, f"Home page missing {tok}"

    # 2. FoodGo Discovery
    disc = (ROOT / "apps/web/src/app/restaurants/page.tsx").read_text(encoding="utf-8")
    for tok in ["Restaurants nearby", "Popular orders today", "Discover Partner Kitchens", "<TwiggyImage"]:
        assert tok in disc, f"Restaurants page missing {tok}"

    # 3. Rao's & Co. Restaurant Detail
    rest = (ROOT / "apps/web/src/app/restaurants/[id]/page.tsx").read_text(encoding="utf-8")
    for tok in ["Signature Creations", "Our Most Celebrated Dishes", "resolveRestaurantImage", "<TwiggyImage"]:
        assert tok in rest, f"Restaurant detail page missing {tok}"

    # 4. YumBites Cart
    cart = (ROOT / "apps/web/src/app/cart/page.tsx").read_text(encoding="utf-8")
    for tok in ['resolveIllustration("empty-cart")', "Add More Items", "Your Shopping Cart", "Continue to Server Preview"]:
        assert tok in cart, f"Cart page missing {tok}"

    # 5. NutriBite Orders + Shuvon Khan Route Tracking
    orders = (ROOT / "apps/web/src/app/orders/page.tsx").read_text(encoding="utf-8")
    for tok in ["Order Summary", "Track Your Order", "Order Again", 'resolveIllustration("empty-orders")', "Ongoing", "Completed", "Cancelled"]:
        assert tok in orders, f"Orders page missing {tok}"

    track = (ROOT / "apps/web/src/app/orders/[id]/page.tsx").read_text(encoding="utf-8")
    assert 'resolveIllustration("delivery-route")' in track and 'resolveAvatar("delivery-partner")' in track

    # 6. CookUnity Taste Profile
    prof = (ROOT / "apps/web/src/components/profile/ProfileSettingsShell.tsx").read_text(encoding="utf-8")
    assert "Taste Profile & Safety Guardrails" in prof and "No allergies" in prof

    contract = json.loads((ROOT / "contracts/customer-commerce-redesign.contract.json").read_text(encoding="utf-8"))
    assert len(contract["redesigned_surfaces"]) == 6

    print("[PASS] Twiggy Genie Chat 2 customer commerce UI redesign validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
