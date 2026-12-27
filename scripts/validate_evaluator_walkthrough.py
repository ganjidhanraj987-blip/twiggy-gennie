#!/usr/bin/env python3
"""Twiggy Genie — Phase 12 · Step 12.4 Evaluator Walkthrough & Final Master Sign-Off Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "docs/EVALUATOR_WALKTHROUGH.md",
    "packages/evaluation/src/reports/evaluatorWalkthrough.ts",
    "apps/web/src/lib/evaluatorWalkthroughSnapshot.ts",
    "apps/web/src/app/evaluation/page.tsx",
    "contracts/evaluator-walkthrough.contract.json",
    "docs/step-12.4-evaluator-walkthrough.md",
    "docs/assets/step_12_4_evaluator_walkthrough.png",
    "tests/unit/evaluator-walkthrough.test.ts",
]

PHASE_12_CONTRACTS = [
    "contracts/deployment-architecture.contract.json",
    "contracts/production-configuration.contract.json",
    "contracts/documentation.contract.json",
    "contracts/evaluator-walkthrough.contract.json",
]

def main() -> int:
    for rel in REQUIRED_FILES + PHASE_12_CONTRACTS:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 12.4 / Phase 12 deliverable: {rel}"
        if rel.endswith((".ts", ".tsx", ".json")):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \\x08 in {rel}"

    # 1. Verify all 3 mandatory walkthrough questions & 29/29 tracker in docs/EVALUATOR_WALKTHROUGH.md
    wt = (ROOT / "docs/EVALUATOR_WALKTHROUGH.md").read_text(encoding="utf-8")
    for tok in [
        "Question 1: Why does the confirmation ID live in code?",
        "Question 2: How does your agent decide whether to ask or act?",
        "Question 3: Describe one evaluation failure and what you changed.",
        "verifyConfirmationRecord",
        "evaluateClarificationNeed",
        "FA-01",
        "INTENT-10",
        "DISH_ALLERGEN_IMPLICATIONS",
        "evaluation-regressions.test.ts",
        "29 / 29",
    ]:
        assert tok in wt, f"docs/EVALUATOR_WALKTHROUGH.md missing {tok}"

    # Count checked items in docs/EVALUATOR_WALKTHROUGH.md
    checked_count = wt.count("- [x] `")
    assert checked_count == 29, f"Expected 29 checked items in Master Completion Tracker, found {checked_count}"

    # 2. Verify programmatic module & /evaluation Walkthrough tab
    ev_wt = (ROOT / "packages/evaluation/src/reports/evaluatorWalkthrough.ts").read_text(encoding="utf-8")
    assert "EVALUATOR_WALKTHROUGH_ANSWERS" in ev_wt and "MASTER_COMPLETION_CHECKLIST" in ev_wt
    ev_page = (ROOT / "apps/web/src/app/evaluation/page.tsx").read_text(encoding="utf-8")
    assert '"walkthrough"' in ev_page and "WALKTHROUGH_QA" in ev_page

    # 3. Verify README links docs/EVALUATOR_WALKTHROUGH.md & marks ALL 12 PHASES COMPLETE
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    assert "docs/EVALUATOR_WALKTHROUGH.md" in readme and "ALL 12 PHASES COMPLETE" in readme

    # 4. Verify contract JSON & full 12-phase sign-off
    contract = json.loads((ROOT / "contracts/evaluator-walkthrough.contract.json").read_text(encoding="utf-8"))
    assert contract["phase_signoff"] is True
    assert contract["master_project_signoff"] is True
    assert contract["master_completion_tracker"]["completed_items"] == 29
    assert contract["master_completion_tracker"]["total_items"] == 29
    assert contract["all_12_phases_completed"] == [f"{i:02d}" for i in range(1, 13)]

    print("[PASS] Twiggy Genie Step 12.4 evaluator walkthrough + FULL 12-PHASE MASTER SIGN-OFF succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
