#!/usr/bin/env python3
"""Twiggy Genie — Phase 09 · Step 9.3 Complete Page Inventory Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_APP_PAGES = [
    "apps/web/src/app/page.tsx",
    "apps/web/src/app/not-found.tsx",
    "apps/web/src/app/login/page.tsx",
    "apps/web/src/app/register/page.tsx",
    "apps/web/src/app/signup/page.tsx",
    "apps/web/src/app/onboarding/page.tsx",
    "apps/web/src/app/profile/page.tsx",
    "apps/web/src/app/genie/page.tsx",
    "apps/web/src/app/restaurants/page.tsx",
    "apps/web/src/app/restaurants/[id]/page.tsx",
    "apps/web/src/app/search/page.tsx",
    "apps/web/src/app/cart/page.tsx",
    "apps/web/src/app/checkout/page.tsx",
    "apps/web/src/app/orders/page.tsx",
    "apps/web/src/app/orders/[id]/page.tsx",
    "apps/web/src/app/developer/page.tsx",
    "apps/web/src/app/evaluation/page.tsx",
    "apps/web/src/app/design-system/page.tsx",
    "apps/web/src/app/components/page.tsx",
]

EXTRA_REQUIRED = [
    "apps/web/src/app/pageInventory.ts",
    "contracts/page-inventory.contract.json",
    "docs/step-9.3-page-inventory.md",
    "docs/assets/step_9_3_page_inventory.png",
    "tests/unit/page-inventory.test.ts",
]

def main() -> int:
    for rel in REQUIRED_APP_PAGES + EXTRA_REQUIRED:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 9.3 deliverable: {rel}"
        if rel.endswith(".tsx") or rel.endswith(".ts"):
            txt = p.read_text(encoding="utf-8")
            assert chr(8) not in txt, f"Control character \x08 in {rel}"
            if rel in REQUIRED_APP_PAGES:
                assert "export default" in txt, f"{rel} missing default export"

    # Verify landing page includes all 4 public sections (How it works, Features, Discovery, MCP)
    home = (ROOT / "apps/web/src/app/page.tsx").read_text(encoding="utf-8")
    for anchor in ['id="how-it-works"', 'id="features"', 'id="discovery"', 'id="mcp"']:
        assert anchor in home, f"Home page missing section {anchor}"

    # Verify Developer Centre composes MCP components & Evaluation Dashboard covers all 4 tabs
    dev = (ROOT / "apps/web/src/app/developer/page.tsx").read_text(encoding="utf-8")
    for comp in ["McpServerStatusCard", "McpToolsCatalogue", "McpToolContractExplorer", "McpClientTestingGuide", "McpSecurityTestMatrix"]:
        assert comp in dev, f"developer/page.tsx missing {comp}"

    ev = (ROOT / "apps/web/src/app/evaluation/page.tsx").read_text(encoding="utf-8")
    for tab in ['"overview"', '"runs"', '"intents"', '"logs"']:
        assert tab in ev, f"evaluation/page.tsx missing tab {tab}"

    contract = json.loads((ROOT / "contracts/page-inventory.contract.json").read_text(encoding="utf-8"))
    assert contract["total_navigation_areas"] == 8
    assert contract["total_screen_targets_covered"] == 41
    assert contract["dedicated_app_router_pages"] == len(REQUIRED_APP_PAGES)

    print("[PASS] Twiggy Genie Step 9.3 complete page inventory validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
