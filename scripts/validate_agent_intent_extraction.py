#!/usr/bin/env python3
"""Twiggy Genie — Phase 08 · Step 8.3 Intent Extraction Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/agent/src/orchestrator/intentExtractor.ts",
    "packages/agent/src/orchestrator/constraintExtractor.ts",
    "packages/agent/src/orchestrator/intentInterpreter.ts",
    "packages/agent/src/orchestrator/index.ts",
    "apps/api/src/routes/genie.ts",
    "apps/web/src/components/ai/ExtractedConstraintsBar.tsx",
    "contracts/agent-intent-extraction.contract.json",
    "docs/step-8.3-intent-extraction.md",
    "docs/assets/step_8_3_intent_extraction.png",
    "tests/unit/agent-intent-extraction.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 8.3 deliverable: {rel}"

    # 1. Hygiene check: ZERO accidental backspace () control characters in any .ts/.tsx file!
    for ext in ("*.ts", "*.tsx"):
        for p in ROOT.rglob(ext):
            raw = p.read_text(encoding="utf-8")
            assert chr(8) not in raw, (
                f"Control character \x08 detected in {p.relative_to(ROOT)} — use raw regex \\b!"
            )

    ext_ts = (ROOT / "packages/agent/src/orchestrator/intentExtractor.ts").read_text(encoding="utf-8")
    ce_ts = (ROOT / "packages/agent/src/orchestrator/constraintExtractor.ts").read_text(encoding="utf-8")
    interp_ts = (ROOT / "packages/agent/src/orchestrator/intentInterpreter.ts").read_text(encoding="utf-8")
    route_ts = (ROOT / "apps/api/src/routes/genie.ts").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")

    for sym in [
        "detectRequestedDishConflicts",
        "extractStructuredIntent",
        "ALLERGEN_CONFLICT",
        "DIET_CONFLICT",
        "HIGH_VALUE_LIKELY",
        "MISSING_CONTEXT_REFERENCE",
    ]:
        assert sym in ext_ts, f"intentExtractor.ts missing {sym}"

    assert "MISSING_CONTEXT_FOR_QUANTITY_UPDATE" in interp_ts
    assert "aadhe" in ce_ts and "teen" in ce_ts and "bina" in ce_ts
    assert "/intent/extract" in route_ts and "extractStructuredIntent" in route_ts
    assert "extractIntent(" in (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")

    # 2. Verify OpenAPI parity
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert openapi["paths"]["/api/genie/intent/extract"]["post"]["operationId"] == "extractGenieIntent"

    # 3. Verify zero duplicate exported types in schemas.ts
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # 4. Verify contract JSON
    contract = json.loads((ROOT / "contracts/agent-intent-extraction.contract.json").read_text(encoding="utf-8"))
    assert contract["official_intents_verified"]["total"] == 40
    assert contract["canonical_roadmap_example"]["expected_output"]["max_budget"] == 300
    assert contract["canonical_roadmap_example"]["expected_output"]["max_eta_minutes"] == 30

    print("[PASS] Twiggy Genie Step 8.3 structured intent extraction validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
