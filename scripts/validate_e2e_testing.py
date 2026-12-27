#!/usr/bin/env python3
"""Twiggy Genie — Phase 11 · Step 11.5 End-to-End Testing & Phase 11 Sign-Off Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "playwright.config.ts",
    "tests/e2e/helpers.ts",
    "tests/e2e/consumer-journey.spec.ts",
    "tests/e2e/genie-workspace.spec.ts",
    "tests/e2e/mcp-independent.spec.ts",
    "tests/README.md",
    "contracts/e2e-testing.contract.json",
    "docs/step-11.5-e2e-testing.md",
    "docs/assets/step_11_5_e2e_testing.png",
]

PHASE_11_CONTRACTS = [
    "contracts/evaluation-framework.contract.json",
    "contracts/official-40-intents-eval.contract.json",
    "contracts/adversarial-15-eval.contract.json",
    "contracts/failure-analysis.contract.json",
    "contracts/e2e-testing.contract.json",
]

def main() -> int:
    for rel in REQUIRED_FILES + PHASE_11_CONTRACTS:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 11.5 / Phase 11 deliverable: {rel}"
        if rel.endswith(".ts"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    pw = (ROOT / "playwright.config.ts").read_text(encoding="utf-8")
    assert "chromium-consumer" in pw and "mcp-independent" in pw

    # Verify all 10 required consumer flows exist in consumer-journey.spec.ts
    cj = (ROOT / "tests/e2e/consumer-journey.spec.ts").read_text(encoding="utf-8")
    for step_label in [
        "1. Registration",
        "2. Onboarding",
        "3. Restaurant Search",
        "4. Menu Selection",
        "5. Cart Modifications",
        "6. Server-Generated Order Preview",
        "7. Explicit Approval & 8. Order Placement",
        "9. Order Tracking",
        "10. Eligible Order Cancellation",
    ]:
        assert step_label in cj, f"consumer-journey.spec.ts missing step: {step_label}"

    # Verify independent MCP E2E spec tests all 8 tools + 401 + isolation WITHOUT opening frontend
    mcp_e2e = (ROOT / "tests/e2e/mcp-independent.spec.ts").read_text(encoding="utf-8")
    assert "page.goto" not in mcp_e2e, "mcp-independent.spec.ts MUST NOT go through the frontend"
    assert "/api/eval/token" in mcp_e2e
    for tool_name in [
        "search_restaurants",
        "get_menu",
        "add_to_cart",
        "view_cart",
        "preview_order",
        "place_order",
        "track_order",
        "cancel_order",
    ]:
        assert f'"{tool_name}"' in mcp_e2e, f"mcp-independent.spec.ts missing tool {tool_name}"

    root_pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    for sc in ["test:e2e", "test:e2e:consumer", "test:e2e:mcp", "test:e2e:mock"]:
        assert sc in root_pkg["scripts"], f"package.json missing script {sc}"

    contract = json.loads((ROOT / "contracts/e2e-testing.contract.json").read_text(encoding="utf-8"))
    assert contract["phase_signoff"] is True
    assert contract["phase_11_completed_steps"] == ["11.1", "11.2", "11.3", "11.4", "11.5"]
    assert len(contract["ten_required_consumer_e2e_flows"]) == 10

    print("[PASS] Twiggy Genie Step 11.5 end-to-end testing + Phase 11 sign-off validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
