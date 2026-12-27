#!/usr/bin/env python3
"""Twiggy Genie — Phase 09 · Step 9.5 Consumer Food Discovery UX Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "apps/web/src/components/discovery/discoveryFilters.ts",
    "apps/web/src/components/discovery/CuisineChipsBar.tsx",
    "apps/web/src/components/discovery/ActiveFilterPills.tsx",
    "apps/web/src/components/discovery/DiscoveryFilterDrawer.tsx",
    "apps/web/src/components/discovery/index.ts",
    "apps/web/src/app/restaurants/page.tsx",
    "apps/web/src/app/restaurants/[id]/page.tsx",
    "apps/web/src/components/food/RestaurantCard.tsx",
    "contracts/food-discovery-ux.contract.json",
    "docs/step-9.5-food-discovery-ux.md",
    "docs/assets/step_9_5_food_discovery_ux.png",
    "tests/unit/food-discovery-ux.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 9.5 deliverable: {rel}"
        if rel.endswith(".ts") or rel.endswith(".tsx"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    df = (ROOT / "apps/web/src/components/discovery/discoveryFilters.ts").read_text(encoding="utf-8")
    drawer = (ROOT / "apps/web/src/components/discovery/DiscoveryFilterDrawer.tsx").read_text(encoding="utf-8")
    listing = (ROOT / "apps/web/src/app/restaurants/page.tsx").read_text(encoding="utf-8")
    detail = (ROOT / "apps/web/src/app/restaurants/[id]/page.tsx").read_text(encoding="utf-8")

    # 1. Verify filter state, URL sync & honest allergen helper
    for sym in [
        "DATASET_CUISINES",
        "countActiveDiscoveryFilters",
        "buildActiveFilterPills",
        "discoveryFiltersToApiQuery",
        "discoveryFiltersToSearchParams",
        "parseDiscoveryFiltersFromSearchParams",
        "formatHonestAllergenNotice",
    ]:
        assert sym in df, f"discoveryFilters.ts missing {sym}"

    # 2. Verify Filter Drawer covers price range, rating, ETA, spice, allergens, open status & accessible dialog
    for tok in [
        'role="dialog"',
        'aria-modal="true"',
        "Escape",
        "Price Range",
        "Minimum Rating",
        "Max Delivery ETA",
        "Spice Preference",
        "Exclude Allergens",
        "Open restaurants only",
    ]:
        assert tok in drawer, f"DiscoveryFilterDrawer missing {tok}"

    # 3. Verify /restaurants wires Filter Drawer, CuisineChipsBar, ActiveFilterPills & Pagination
    for tok in ["DiscoveryFilterDrawer", "CuisineChipsBar", "ActiveFilterPills", "Pagination", "RestaurantCard"]:
        assert tok in listing, f"restaurants/page.tsx missing {tok}"

    # 4. Verify /restaurants/[id] uses real restaurantsApi.getMenu() & honest allergen disclosure
    assert "restaurantsApi.getMenu(" in detail and "restaurantsApi.menu(" not in detail
    assert "formatHonestAllergenNotice" in detail and '"allergen-free"' not in detail.lower()

    contract = json.loads((ROOT / "contracts/food-discovery-ux.contract.json").read_text(encoding="utf-8"))
    assert len(contract["dataset_cuisines_verified"]) == 8
    assert contract["grounded_honesty_invariant"] is True

    print("[PASS] Twiggy Genie Step 9.5 consumer food discovery UX validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
