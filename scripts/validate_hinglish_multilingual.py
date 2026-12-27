#!/usr/bin/env python3
"""Twiggy Genie — Phase 10 · Step 10.3 Hinglish & Multilingual Intent Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/agent/src/orchestrator/multilingualNormalizer.ts",
    "packages/agent/src/orchestrator/constraintExtractor.ts",
    "packages/agent/src/orchestrator/intentInterpreter.ts",
    "apps/api/src/routes/genie.ts",
    "apps/web/src/components/ai/LanguageModeBadge.tsx",
    "apps/web/src/components/genie/GenieWorkspace.tsx",
    "contracts/hinglish-multilingual.contract.json",
    "docs/step-10.3-hinglish-multilingual.md",
    "docs/assets/step_10_3_hinglish_multilingual.png",
    "tests/unit/hinglish-multilingual.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 10.3 deliverable: {rel}"
        if rel.endswith(".ts") or rel.endswith(".tsx"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    ml_ts = (ROOT / "packages/agent/src/orchestrator/multilingualNormalizer.ts").read_text(encoding="utf-8")
    ce_ts = (ROOT / "packages/agent/src/orchestrator/constraintExtractor.ts").read_text(encoding="utf-8")
    interp_ts = (ROOT / "packages/agent/src/orchestrator/intentInterpreter.ts").read_text(encoding="utf-8")
    route_ts = (ROOT / "apps/api/src/routes/genie.ts").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")

    # 1. Verify core exports & Devanagari/currency/regional support
    for sym in [
        "detectInputLanguage",
        "convertDevanagariDigits",
        "parseIndianCurrencyExpressions",
        "normalizeMultilingualFoodQuery",
        "INDIAN_CURRENCY_WORD_MAP",
        "REGIONAL_FOOD_GLOSSARY",
        "dedh",
        "dhai",
        "golgappe",
        "pesarattu",
    ]:
        assert sym in ml_ts, f"multilingualNormalizer.ts missing {sym}"

    # 2. Verify wired into both constraintExtractor & intentInterpreter
    assert "normalizeMultilingualFoodQuery(" in ce_ts
    assert "normalizeMultilingualFoodQuery(" in interp_ts
    assert "`${prefix}/multilingual/normalize`" in route_ts
    assert "LanguageModeBadge" in (ROOT / "apps/web/src/components/genie/GenieWorkspace.tsx").read_text(encoding="utf-8")

    # 3. Verify OpenAPI parity & zero duplicate exported types
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert openapi["paths"]["/api/genie/multilingual/normalize"]["post"]["operationId"] == "normalizeGenieMultilingual"

    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    contract = json.loads((ROOT / "contracts/hinglish-multilingual.contract.json").read_text(encoding="utf-8"))
    assert len(contract["five_required_test_dimensions"]) == 5

    print("[PASS] Twiggy Genie Step 10.3 Hinglish & multilingual intent validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
