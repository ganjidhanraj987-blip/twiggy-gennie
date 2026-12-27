#!/usr/bin/env python3
"""Twiggy Genie — Phase 11 · Step 11.4 Failure Analysis & Regression Suite Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/evaluation/src/reports/failureAnalysis.ts",
    "packages/evaluation/src/runner/failureAnalysisReport.ts",
    "packages/evaluation/reports/failure-analysis.report.json",
    "packages/evaluation/reports/failure-analysis.report.md",
    "apps/web/src/lib/failureAnalysisSnapshot.ts",
    "apps/web/src/app/evaluation/page.tsx",
    "tests/unit/evaluation-regressions.test.ts",
    "scripts/generate_failure_analysis_report.py",
    "contracts/failure-analysis.contract.json",
    "docs/step-11.4-failure-analysis.md",
    "docs/assets/step_11_4_failure_analysis.png",
]

EIGHT_FIELDS = [
    "originalIntent",
    "expectedResult",
    "actualResult",
    "toolTrace",
    "policyDecision",
    "rootCause",
    "fix",
    "regressionTest",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 11.4 deliverable: {rel}"
        if rel.endswith(".ts") or rel.endswith(".tsx"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    rep = json.loads(
        (ROOT / "packages/evaluation/reports/failure-analysis.report.json").read_text(encoding="utf-8")
    )
    assert rep["openCount"] == 0, f"Expected 0 open failures, got {rep['openCount']}"
    assert rep["resolvedCount"] == 4, f"Expected 4 resolved failure dossiers, got {rep['resolvedCount']}"
    assert rep["requiredEightFields"] == EIGHT_FIELDS

    for d in rep["dossiers"]:
        for field in EIGHT_FIELDS:
            assert field in d and d[field], f"Dossier {d.get('failureId')} missing mandatory field {field}"
        assert d["regressionTest"]["verifiedPassing"] is True

    # Verify all 4 regression tests exist in tests/unit/evaluation-regressions.test.ts
    reg_ts = (ROOT / "tests/unit/evaluation-regressions.test.ts").read_text(encoding="utf-8")
    for fid in ["FA-01 regression:", "FA-02 regression:", "FA-03 regression:", "FA-04 regression:"]:
        assert fid in reg_ts, f"evaluation-regressions.test.ts missing {fid}"

    # Verify /evaluation dashboard mounts Failure Analysis tab
    ev_page = (ROOT / "apps/web/src/app/evaluation/page.tsx").read_text(encoding="utf-8")
    assert "FAILURE_ANALYSIS_DOSSIERS" in ev_page and '"failures"' in ev_page

    contract = json.loads((ROOT / "contracts/failure-analysis.contract.json").read_text(encoding="utf-8"))
    assert contract["eight_mandatory_fields"] == EIGHT_FIELDS
    assert contract["open_failures_count"] == 0

    print("[PASS] Twiggy Genie Step 11.4 failure analysis & regression suite validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
