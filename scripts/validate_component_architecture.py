#!/usr/bin/env python3
"""Twiggy Genie — Phase 09 · Step 9.2 Reusable Component Architecture Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

GROUPS = {
    "layout": ["AppShell", "Sidebar", "Header", "Footer"],
    "navigation": ["Breadcrumb", "Tabs", "MobileNav"],
    "forms": ["Input", "Select", "Checkbox", "Radio"],
    "feedback": ["Toast", "Alert", "Modal", "Tooltip"],
    "food": ["RestaurantCard", "DishCard", "FoodBadge"],
    "ai": ["ChatMessage", "ChatInput", "ToolTrace"],
    "commerce": ["CartItem", "PriceSummary", "CheckoutPreview"],
    "orders": ["OrderTimeline", "OrderStatus"],
    "data": ["Table", "Pagination", "EmptyState"],
}

EXTRA_REQUIRED = [
    "apps/web/src/components/registry.ts",
    "apps/web/src/components/index.ts",
    "apps/web/src/components/design-system/ComponentLibraryShowcase.tsx",
    "apps/web/src/app/components/page.tsx",
    "contracts/component-architecture.contract.json",
    "docs/step-9.2-component-architecture.md",
    "docs/assets/step_9_2_component_architecture.png",
    "tests/unit/component-architecture.test.ts",
]

def main() -> int:
    for rel in EXTRA_REQUIRED:
        assert (ROOT / rel).exists(), f"Missing Step 9.2 deliverable: {rel}"

    root_barrel = (ROOT / "apps/web/src/components/index.ts").read_text(encoding="utf-8")
    total_checked = 0

    for gid, comps in GROUPS.items():
        gdir = ROOT / "apps/web/src/components" / gid
        barrel_path = gdir / "index.ts"
        assert barrel_path.exists(), f"Missing group barrel: {barrel_path.relative_to(ROOT)}"
        assert f'export * from "./{gid}";' in root_barrel, f"Root barrel missing ./{gid}"
        barrel_src = barrel_path.read_text(encoding="utf-8")

        for comp in comps:
            cpath = gdir / f"{comp}.tsx"
            assert cpath.exists(), f"Missing canonical component: {cpath.relative_to(ROOT)}"
            src = cpath.read_text(encoding="utf-8")
            assert chr(8) not in src, f"Control character \x08 in {cpath.relative_to(ROOT)}"
            assert re.search(rf"export\s+(?:function|const)\s+{comp}\b", src), (
                f"{cpath.relative_to(ROOT)} missing export {comp}"
            )
            assert f"./{comp}" in barrel_src, f"{barrel_path.relative_to(ROOT)} missing ./{comp}"
            total_checked += 1

    assert total_checked == 29, f"Expected 29 canonical components, verified {total_checked}"

    # Verify DishCard honesty (never claims allergen-free) & accessibility hooks in Modal/Tabs
    dish_src = (ROOT / "apps/web/src/components/food/DishCard.tsx").read_text(encoding="utf-8")
    assert "allergenNotice" in dish_src and '"allergen-free"' not in dish_src.lower()
    modal_src = (ROOT / "apps/web/src/components/feedback/Modal.tsx").read_text(encoding="utf-8")
    assert 'role="dialog"' in modal_src and 'aria-modal="true"' in modal_src and "Escape" in modal_src

    contract = json.loads((ROOT / "contracts/component-architecture.contract.json").read_text(encoding="utf-8"))
    assert contract["total_component_groups"] == 9
    assert contract["total_canonical_components"] == 29

    print("[PASS] Twiggy Genie Step 9.2 reusable component architecture validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
