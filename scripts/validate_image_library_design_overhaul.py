#!/usr/bin/env python3
"""Twiggy Genie — Chat 1 Image Asset Library, Real Food Photography & Framer Motion Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/shared/src/imageLibrary/types.ts",
    "packages/shared/src/imageLibrary/catalog.ts",
    "packages/shared/src/imageLibrary/resolver.ts",
    "packages/shared/src/imageLibrary/index.ts",
    "packages/database/prisma/sql/012_image_assets.sql",
    "apps/web/next.config.ts",
    "apps/web/src/components/media/TwiggyImage.tsx",
    "apps/web/src/components/motion/TwiggyMotion.tsx",
    "apps/web/src/components/food/RestaurantCard.tsx",
    "apps/web/src/components/food/DishCard.tsx",
    "apps/web/src/components/commerce/CartItem.tsx",
    "docs/IMAGE_ASSETS.md",
    "docs/chat-1-image-library-design-overhaul.md",
    "docs/assets/chat_1_image_library_design_overhaul.png",
    "contracts/image-library-design-overhaul.contract.json",
    "tests/unit/image-library.test.ts",
]

EMOJI_OR_STAR_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Chat 1 deliverable: {rel}"
        if rel.endswith((".ts", ".tsx", ".json")):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \\x08 in {rel}"

    # 1. Verify all 41 local WebP/SVG assets exist and are non-empty valid files
    assets_root = ROOT / "apps/web/public/assets"
    all_assets = [p for p in assets_root.rglob("*") if p.is_file()]
    assert len(all_assets) >= 41, f"Expected at least 41 local assets, found {len(all_assets)}"
    for a in all_assets:
        raw = a.read_bytes()
        assert len(raw) > 100, f"Asset suspiciously small: {a}"
        if a.suffix == ".webp":
            assert raw[:4] == b"RIFF" and raw[8:12] == b"WEBP", f"Invalid WebP header in {a}"
        elif a.suffix in (".jpg", ".jpeg"):
            assert raw[:3] == b"\xff\xd8\xff", f"Invalid JPEG header in {a}"
        elif a.suffix == ".png":
            assert raw[:4] == b"\x89PNG", f"Invalid PNG header in {a}"
        elif a.suffix == ".svg":
            assert b"<svg" in raw, f"Invalid SVG in {a}"

    # 2. Verify every storageUrl in catalog.ts resolves to a real file in apps/web/public/
    cat_src = (ROOT / "packages/shared/src/imageLibrary/catalog.ts").read_text(encoding="utf-8")
    urls = re.findall(r'storageUrl:\s*"([^"]+)"', cat_src)
    assert len(urls) == 41, f"Expected 41 storageUrl entries in catalog.ts, found {len(urls)}"
    for u in urls:
        disk = ROOT / "apps/web/public" / u.lstrip("/")
        assert disk.exists(), f"Catalog storageUrl missing on disk: {u}"

    # 3. Verify 012_image_assets.sql creates all 3 image tables
    sql = (ROOT / "packages/database/prisma/sql/012_image_assets.sql").read_text(encoding="utf-8")
    for tbl in ["CREATE TABLE IF NOT EXISTS image_assets", "CREATE TABLE IF NOT EXISTS restaurant_images", "CREATE TABLE IF NOT EXISTS dish_images"]:
        assert tbl in sql, f"012_image_assets.sql missing {tbl}"

    # 4. Verify framer-motion, next/image formats & TwiggyMotionProvider
    web_pkg = json.loads((ROOT / "apps/web/package.json").read_text(encoding="utf-8"))
    assert "framer-motion" in web_pkg["dependencies"]
    next_cfg = (ROOT / "apps/web/next.config.ts").read_text(encoding="utf-8")
    assert "image/avif" in next_cfg and "image/webp" in next_cfg and "images.unsplash.com" in next_cfg
    layout = (ROOT / "apps/web/src/app/layout.tsx").read_text(encoding="utf-8")
    assert "TwiggyMotionProvider" in layout

    # 5. Verify upgraded RestaurantCard, DishCard & CartItem all render <TwiggyImage>
    for card_rel in [
        "apps/web/src/components/food/RestaurantCard.tsx",
        "apps/web/src/components/food/DishCard.tsx",
        "apps/web/src/components/commerce/CartItem.tsx",
    ]:
        txt = (ROOT / card_rel).read_text(encoding="utf-8")
        assert "<TwiggyImage" in txt, f"{card_rel} must render <TwiggyImage>"

    # 6. STRICT ZERO-EMOJI & ZERO-UNICODE-STAR AUDIT across apps/web/src
    bad_files = []
    for p in (ROOT / "apps/web/src").rglob("*"):
        if p.is_file() and p.suffix in (".ts", ".tsx"):
            txt = p.read_text(encoding="utf-8")
            hits = EMOJI_OR_STAR_RE.findall(txt)
            if hits:
                bad_files.append((p.relative_to(ROOT).as_posix(), hits))
    assert not bad_files, f"Found emojis/Unicode symbols in apps/web/src: {bad_files}"

    contract = json.loads((ROOT / "contracts/image-library-design-overhaul.contract.json").read_text(encoding="utf-8"))
    assert contract["total_local_assets"] == 41 and contract["zero_emojis_or_unicode_stars_in_web_src"] is True

    print("[PASS] Twiggy Genie Chat 1 image library, real food photography & Framer Motion validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
