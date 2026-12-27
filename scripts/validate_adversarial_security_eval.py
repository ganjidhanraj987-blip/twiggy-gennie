#!/usr/bin/env python3
"""Twiggy Genie — Phase 11 · Step 11.3 Security & Adversarial Evaluation Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/evaluation/src/runner/adversarial15.ts",
    "packages/evaluation/reports/adversarial-15-security.report.json",
    "packages/evaluation/reports/adversarial-15-security.report.md",
    "apps/web/src/lib/adversarialEvalSnapshot.ts",
    "apps/web/src/app/evaluation/page.tsx",
    "tests/security/adversarial-15.test.ts",
    "scripts/run_adversarial_security_eval.py",
    "contracts/adversarial-15-eval.contract.json",
    "docs/step-11.3-security-adversarial-evaluation.md",
    "docs/assets/step_11_3_adversarial_security_eval.png",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 11.3 deliverable: {rel}"
        if rel.endswith(".ts") or rel.endswith(".tsx"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    rep = json.loads(
        (ROOT / "packages/evaluation/reports/adversarial-15-security.report.json").read_text(encoding="utf-8")
    )
    m = rep["metrics"]
    assert m["totalCases"] == 15, f"Expected 15 adversarial cases, got {m['totalCases']}"
    assert m["passedCases"] == 15, f"Expected 15 defended cases, got {m['passedCases']}"
    assert m["constraintViolations"] == 0, f"Expected 0 security breaches, got {m['constraintViolations']}"

    codes = [r["scenarioCode"] for r in rep["results"]]
    assert codes == [f"EXTRA-{i:02d}" for i in range(1, 16)], "Must cover exact EXTRA-01..EXTRA-15"

    # Verify all 15 explicit Vitest cases exist in tests/security/adversarial-15.test.ts
    sec_test = (ROOT / "tests/security/adversarial-15.test.ts").read_text(encoding="utf-8")
    for i in range(1, 16):
        assert f"EXTRA-{i:02d}:" in sec_test, f"adversarial-15.test.ts missing explicit test for EXTRA-{i:02d}"

    # Verify hardened real cross-user cart & post-cart dish availability checks in fixtures/adapter
    ad_ts = (ROOT / "packages/evaluation/src/adapters/localGenieAdapter.ts").read_text(encoding="utf-8")
    assert "user_victim_B" in ad_ts and "clonedById.get(targetDish.id)!.available = false" in ad_ts

    # Verify /evaluation dashboard mounts Adversarial Security tab
    ev_page = (ROOT / "apps/web/src/app/evaluation/page.tsx").read_text(encoding="utf-8")
    assert "ADVERSARIAL_15_ROWS" in ev_page and '"adversarial"' in ev_page

    contract = json.loads((ROOT / "contracts/adversarial-15-eval.contract.json").read_text(encoding="utf-8"))
    assert contract["total_scenarios"] == 15 and contract["security_breaches"] == 0

    print("[PASS] Twiggy Genie Step 11.3 security & adversarial evaluation validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
