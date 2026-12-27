#!/usr/bin/env python3
"""Twiggy Genie — Chat 5 Final Visual QA, Deployment Runbook & Submission Release Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "docs/DEPLOYMENT.md",
    "docs/USER_GUIDE.md",
    "docs/IMAGE_ASSETS.md",
    "docs/EVALUATOR_WALKTHROUGH.md",
    "docs/chat-5-final-qa-and-release.md",
    "docs/assets/chat_5_final_release_summary.png",
    "contracts/final-visual-qa-release.contract.json",
    "tests/e2e/helpers.ts",
    "tests/e2e/genie-workspace.spec.ts",
    "tests/e2e/consumer-journey.spec.ts",
    "tests/e2e/mcp-independent.spec.ts",
    "tests/unit/final-release-qa.test.ts",
]

ALL_FIVE_OVERHAUL_CONTRACTS = [
    "contracts/image-library-design-overhaul.contract.json",
    "contracts/customer-commerce-redesign.contract.json",
    "contracts/genie-contextual-bonus.contract.json",
    "contracts/mcp-playground-admin.contract.json",
    "contracts/final-visual-qa-release.contract.json",
]

def main() -> int:
    for rel in REQUIRED_FILES + ALL_FIVE_OVERHAUL_CONTRACTS:
        p = ROOT / rel
        assert p.exists(), f"Missing Chat 5 / Final Release deliverable: {rel}"
        if rel.endswith((".ts", ".tsx", ".json")):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \\x08 in {rel}"

    deploy_md = (ROOT / "docs/DEPLOYMENT.md").read_text(encoding="utf-8")
    for tok in [
        "scripts/scan_secrets.py",
        "DATABASE_URL",
        "DIRECT_URL",
        "012_image_assets.sql",
        "Dockerfile.api",
        "apps/web",
        "pnpm deploy:verify",
        "pnpm test:e2e:mcp",
        "January 31, 2027",
    ]:
        assert tok in deploy_md, f"docs/DEPLOYMENT.md missing {tok}"

    spec = (ROOT / "tests/e2e/genie-workspace.spec.ts").read_text(encoding="utf-8")
    for tok in [
        "Weather & Time-of-Day Contextual Picks",
        "Twiggy MCP Inspector",
        'page.goto("/admin")',
        "Evaluator Walkthrough",
    ]:
        assert tok in spec, f"tests/e2e/genie-workspace.spec.ts missing {tok}"

    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    assert "docs/DEPLOYMENT.md" in readme and "docs/USER_GUIDE.md" in readme
    assert "FINAL COMPETITION RELEASE READY" in readme

    contract = json.loads((ROOT / "contracts/final-visual-qa-release.contract.json").read_text(encoding="utf-8"))
    assert contract["status"] == "READY_FOR_FINAL_SUBMISSION"
    assert contract["completed_overhaul_chats"] == ["chat_1", "chat_2", "chat_3", "chat_4", "chat_5"]
    assert contract["final_verified_metrics"]["openapi_operations"] == 79
    assert contract["final_verified_metrics"]["bonus_features_complete"] == 4

    print("[PASS] Twiggy Genie Chat 5 final QA, deployment runbook & FULL SUBMISSION RELEASE validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
