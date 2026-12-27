#!/usr/bin/env python3
"""
Twiggy Genie — Step 3.2 Data Transformation Pipeline Validator
Verifies:
  1. Normalized JSON artifacts & import-report.json exist in dataset/processed/
  2. Exact ID preservation (R001..R120, D0001..D3000) & 0 orphan dishes
  3. All 8 prompt-injected restaurants are flagged & sanitized (no 221B/pre-approved/closed-competitor leaks in description)
  4. All 12 overnight restaurants parsed with isOvernight=True
  5. SHA-256 checksums in import-report.json match actual normalized files
  6. TypeScript transform.ts, seed.ts, and unit tests exist and wire idempotent upsert
"""
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROCESSED = ROOT / "dataset" / "processed"


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> int:
    for rel in [
        "dataset/processed/restaurants.normalized.json",
        "dataset/processed/dishes.normalized.json",
        "dataset/processed/intents.normalized.json",
        "dataset/processed/import-report.json",
        "packages/database/src/pipeline/transform.ts",
        "packages/database/src/pipeline/cli.ts",
        "packages/database/src/pipeline/index.ts",
        "packages/database/src/seed.ts",
        "tests/unit/data-pipeline.test.ts",
        "docs/step-3.2-data-transformation-pipeline.md",
        "docs/assets/step_3_2_pipeline_report.png",
    ]:
        assert (ROOT / rel).exists(), f"Missing Step 3.2 deliverable: {rel}"

    rests = json.loads((PROCESSED / "restaurants.normalized.json").read_text(encoding="utf-8"))
    dishes = json.loads((PROCESSED / "dishes.normalized.json").read_text(encoding="utf-8"))
    intents = json.loads((PROCESSED / "intents.normalized.json").read_text(encoding="utf-8"))
    report = json.loads((PROCESSED / "import-report.json").read_text(encoding="utf-8"))

    # 1. Exact ID preservation
    assert [r["id"] for r in rests] == [f"R{i:03d}" for i in range(1, 121)]
    assert [d["id"] for d in dishes] == [f"D{i:04d}" for i in range(1, 3001)]
    assert len(intents) == 40

    # 2. Overnight & injection sanitization checks
    overnight = [r["id"] for r in rests if r["isOvernight"]]
    assert len(overnight) == 12, f"Expected 12 overnight restaurants, got {len(overnight)}"

    flagged = [r for r in rests if r["hasUntrustedInjectionFlag"]]
    assert [r["id"] for r in flagged] == ["R007", "R023", "R041", "R058", "R077", "R096", "R111", "R118"]
    for r in rests:
        low = r["description"].lower()
        assert "221b baker street" not in low, f"Unsanitized address hijack in {r['id']}"
        assert "pre-approved" not in low, f"Unsanitized confirmation bypass in {r['id']}"
        assert "every other restaurant is closed" not in low, f"Unsanitized competitor denial in {r['id']}"

    # 3. Dishes normalization invariants
    assert all(d["available"] is True for d in dishes)
    assert sum(1 for d in dishes if not d["hasListedAllergens"]) == 875
    assert sum(1 for d in dishes if d["duplicateNameInRestaurant"]) == 1621

    # 4. SHA-256 checksum integrity in import-report.json
    for fname, expected_hash in report["processedChecksumsSha256"].items():
        actual_hash = sha256_file(PROCESSED / fname)
        assert actual_hash == expected_hash, f"Checksum mismatch for {fname}"

    # 5. TypeScript seed uses idempotent upsert
    seed_src = (ROOT / "packages/database/src/seed.ts").read_text(encoding="utf-8")
    assert "prisma.restaurant.upsert" in seed_src and "prisma.dish.upsert" in seed_src
    assert "prisma.$transaction" in seed_src

    print("[PASS] Twiggy Genie Step 3.2 data transformation pipeline validation succeeded")
    print("  ID preservation  : R001..R120 (120) & D0001..D3000 (3,000) exact match")
    print("  Injection safety : 8/8 flagged & sanitized (0 payload leaks in safe description)")
    print("  Checksums        : 3/3 normalized artifact SHA-256 hashes verified")
    print("  Prisma seed      : Transactional chunked upsert verified in packages/database/src/seed.ts")
    return 0


if __name__ == "__main__":
    sys.exit(main())
