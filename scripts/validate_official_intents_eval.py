#!/usr/bin/env python3
"""Twiggy Genie — Phase 11 · Step 11.2 Official 40 Sample Intents Evaluation Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/evaluation/src/runner/official40.ts",
    "packages/evaluation/reports/official-40-intents.report.json",
    "packages/evaluation/reports/official-40-intents.report.md",
    "apps/web/src/lib/officialEvalSnapshot.ts",
    "apps/web/src/app/evaluation/page.tsx",
    "scripts/run_official_intents_eval.py",
    "contracts/official-40-intents-eval.contract.json",
    "docs/EVALUATION.md",
    "docs/step-11.2-official-sample-intents.md",
    "docs/assets/step_11_2_official_40_intents.png",
    "tests/unit/evaluation-official-40.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 11.2 deliverable: {rel}"
        if rel.endswith(".ts") or rel.endswith(".tsx"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    rep = json.loads(
        (ROOT / "packages/evaluation/reports/official-40-intents.report.json").read_text(encoding="utf-8")
    )
    m = rep["metrics"]
    assert m["totalCases"] == 40, f"Expected 40 official intents, got {m['totalCases']}"
    assert m["passedCases"] == 40, f"Expected 40 passed intents, got {m['passedCases']}"
    assert m["constraintViolations"] == 0, f"Expected 0 constraint violations, got {m['constraintViolations']}"
    assert len(rep["results"]) == 40

    codes = [r["scenarioCode"] for r in rep["results"]]
    expected_codes = [f"INTENT-{i:02d}" for i in range(1, 41)]
    assert codes == expected_codes, "Official report must cover exact INTENT-01..INTENT-40 in order"

    # Verify both Step 11.2 agent fixes are present
    ie_ts = (ROOT / "packages/agent/src/orchestrator/intentExtractor.ts").read_text(encoding="utf-8")
    assert "Chinese cuisine (soy-based)" in ie_ts
    do_ts = (ROOT / "packages/agent/src/orchestrator/discoveryOrchestrator.ts").read_text(encoding="utf-8")
    assert "tc_discover_token_" in do_ts

    # Verify /evaluation dashboard hydrates from real officialEvalSnapshot
    ev_page = (ROOT / "apps/web/src/app/evaluation/page.tsx").read_text(encoding="utf-8")
    assert "OFFICIAL_40_ROWS" in ev_page and "OFFICIAL_40_SUMMARY" in ev_page

    contract = json.loads((ROOT / "contracts/official-40-intents-eval.contract.json").read_text(encoding="utf-8"))
    assert contract["total_intents_evaluated"] == 40
    assert contract["constraint_violations"] == 0

    print("[PASS] Twiggy Genie Step 11.2 official 40 sample intents evaluation validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
