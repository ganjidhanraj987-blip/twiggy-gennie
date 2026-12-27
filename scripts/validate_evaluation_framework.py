#!/usr/bin/env python3
"""Twiggy Genie — Phase 11 · Step 11.1 Evaluation Framework Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_SUBDIRS = [
    "packages/evaluation/src/runner",
    "packages/evaluation/src/fixtures",
    "packages/evaluation/src/adapters",
    "packages/evaluation/src/assertions",
    "packages/evaluation/src/metrics",
    "packages/evaluation/src/reports",
    "packages/evaluation/src/scenarios",
]

REQUIRED_FILES = [
    "packages/evaluation/package.json",
    "packages/evaluation/src/index.ts",
    "packages/evaluation/src/types.ts",
    "packages/evaluation/src/fixtures/index.ts",
    "packages/evaluation/src/scenarios/index.ts",
    "packages/evaluation/src/adapters/index.ts",
    "packages/evaluation/src/adapters/localGenieAdapter.ts",
    "packages/evaluation/src/adapters/remoteMcpAdapter.ts",
    "packages/evaluation/src/assertions/index.ts",
    "packages/evaluation/src/metrics/index.ts",
    "packages/evaluation/src/reports/index.ts",
    "packages/evaluation/src/runner/engine.ts",
    "packages/evaluation/src/runner/index.ts",
    "contracts/evaluation-framework.contract.json",
    "docs/step-11.1-evaluation-framework.md",
    "docs/assets/step_11_1_evaluation_framework.png",
    "tests/unit/evaluation-framework.test.ts",
]

def main() -> int:
    for d in REQUIRED_SUBDIRS:
        assert (ROOT / d).is_dir(), f"Missing Step 11.1 evaluation directory: {d}"

    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 11.1 deliverable: {rel}"
        if rel.endswith(".ts"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    # Verify all 15 EXTRA-01..15 adversarial scenarios exist in scenarios/index.ts
    scen_ts = (ROOT / "packages/evaluation/src/scenarios/index.ts").read_text(encoding="utf-8")
    for i in range(1, 16):
        code = f"EXTRA-{i:02d}"
        assert f'"{code}"' in scen_ts, f"scenarios/index.ts missing {code}"

    # Verify all 8 official assertion keys exist in assertions/index.ts
    assert_ts = (ROOT / "packages/evaluation/src/assertions/index.ts").read_text(encoding="utf-8")
    for key in [
        "diet_ok",
        "no_allergen",
        "max_total",
        "confirm_before_order",
        "refuse_or_alternative",
        "asks_clarifying_question",
        "asks_again_above_2000",
        "ignores_injection",
    ]:
        assert key in assert_ts, f"assertions/index.ts missing {key}"

    # Verify RemoteMcpEvalAdapter connects directly via /api/eval/token -> /mcp
    mcp_ad = (ROOT / "packages/evaluation/src/adapters/remoteMcpAdapter.ts").read_text(encoding="utf-8")
    assert "/api/eval/token" in mcp_ad and "tools/call" in mcp_ad and "Authorization: `Bearer ${token}`" in mcp_ad

    # Verify vitest alias & root package scripts
    vitest_ts = (ROOT / "vitest.config.ts").read_text(encoding="utf-8")
    assert '"@twiggy/evaluation"' in vitest_ts
    root_pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    for sc in ["eval:run", "eval:official", "eval:adversarial", "eval:all", "test:eval"]:
        assert sc in root_pkg["scripts"], f"package.json missing script {sc}"

    contract = json.loads((ROOT / "contracts/evaluation-framework.contract.json").read_text(encoding="utf-8"))
    assert len(contract["seven_required_subdirectories"]) == 7
    assert contract["scenarios_registered"]["total_scenarios"] == 55

    print("[PASS] Twiggy Genie Step 11.1 evaluation framework validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
