#!/usr/bin/env python3
"""Twiggy Genie — Phase 09 · Step 9.1 Premium Design System Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "apps/web/src/design-system/tokens.ts",
    "apps/web/src/design-system/typography.ts",
    "apps/web/src/design-system/motion.ts",
    "apps/web/src/design-system/accessibility.ts",
    "apps/web/src/design-system/foodPhotography.ts",
    "apps/web/src/design-system/index.ts",
    "apps/web/tailwind.config.ts",
    "apps/web/src/app/globals.css",
    "apps/web/src/app/layout.tsx",
    "apps/web/src/components/design-system/DesignSystemShowcase.tsx",
    "apps/web/src/app/design-system/page.tsx",
    "contracts/design-system.contract.json",
    "docs/step-9.1-design-system.md",
    "docs/assets/step_9_1_design_system.png",
    "tests/unit/design-system.test.ts",
]

EIGHT_COLORS = ["forest", "fresh", "mint", "cream", "charcoal", "white", "citrus", "coral"]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 9.1 deliverable: {rel}"

    # 1. Verify zero accidental  control characters in all web TS/TSX files
    for ext in ("*.ts", "*.tsx"):
        for p in (ROOT / "apps/web/src").rglob(ext):
            assert chr(8) not in p.read_text(encoding="utf-8"), (
                f"Control character \x08 found in {p.relative_to(ROOT)}"
            )

    tokens_ts = (ROOT / "apps/web/src/design-system/tokens.ts").read_text(encoding="utf-8")
    typo_ts = (ROOT / "apps/web/src/design-system/typography.ts").read_text(encoding="utf-8")
    a11y_ts = (ROOT / "apps/web/src/design-system/accessibility.ts").read_text(encoding="utf-8")
    tw_ts = (ROOT / "apps/web/tailwind.config.ts").read_text(encoding="utf-8")
    css = (ROOT / "apps/web/src/app/globals.css").read_text(encoding="utf-8")
    layout_tsx = (ROOT / "apps/web/src/app/layout.tsx").read_text(encoding="utf-8")

    # 2. Verify all 8 brand colors in tokens.ts, tailwind.config.ts & globals.css
    for c in EIGHT_COLORS:
        assert f"{c}:" in tokens_ts, f"tokens.ts missing color {c}"
        assert f"{c}:" in tw_ts, f"tailwind.config.ts missing color {c}"
        assert f"--twiggy-{c}:" in css, f"globals.css missing --twiggy-{c}"

    # 3. Verify typography, tabular-nums, 12-20px radii, reduced-motion & skip link
    assert "Geist" in typo_ts and "Inter" in typo_ts and "formatInr" in typo_ts
    assert "contrastRatio" in a11y_ts and "auditDesignSystemContrast" in a11y_ts
    assert "prefers-reduced-motion: reduce" in css and "tabular-nums" in css
    assert 'data-scroll-behavior="smooth"' in layout_tsx and "Skip to main content" in layout_tsx
    for px in ["12px", "14px", "16px", "18px", "20px"]:
        assert px in tw_ts, f"tailwind.config.ts missing radius {px}"

    # 4. Verify contract JSON & all WCAG AA ratios >= 4.5
    contract = json.loads((ROOT / "contracts/design-system.contract.json").read_text(encoding="utf-8"))
    assert len(contract["brand_colors"]) == 8
    assert contract["interface_characteristics"]["wcag_2_1_aa_contrast_verified"] is True
    for pair in contract["wcag_contrast_audit"]:
        assert pair["ratio"] >= 4.5 and pair["passesAA"] is True

    print("[PASS] Twiggy Genie Step 9.1 premium design system validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
