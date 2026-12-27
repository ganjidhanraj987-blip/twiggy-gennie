#!/usr/bin/env python3
"""Twiggy Genie — Phase 12 · Step 12.3 Final Documentation Suite Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

SIX_DOCS = [
    "README.md",
    "docs/ARCHITECTURE.md",
    "docs/API.md",
    "docs/MCP.md",
    "docs/SECURITY.md",
    "docs/EVALUATION.md",
]

REQUIRED_STEP_FILES = [
    *SIX_DOCS,
    "contracts/documentation.contract.json",
    "docs/step-12.3-documentation.md",
    "docs/assets/step_12_3_documentation_suite.png",
    "tests/unit/documentation-audit.test.ts",
]

MD_LINK_RE = re.compile(r"\[[^\]]+\]\(([^)]+)\)")

def main() -> int:
    for rel in REQUIRED_STEP_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 12.3 deliverable: {rel}"

    # 1. Verify all 6 flagship docs are substantial and have zero broken relative links
    for rel in SIX_DOCS:
        p = ROOT / rel
        txt = p.read_text(encoding="utf-8")
        assert len(txt) >= 1500, f"{rel} unexpectedly short ({len(txt)} chars)"
        for m in MD_LINK_RE.finditer(txt):
            target = m.group(1).strip()
            if target.startswith(("http://", "https://", "#", "mailto:")):
                continue
            clean = target.split("#")[0]
            resolved = (p.parent / clean).resolve()
            assert resolved.exists(), f"Broken relative link in {rel} -> {target}"

    # 2. Verify exact cross-document parity against live OpenAPI & evaluation reports
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    op_count = sum(len(v) for v in openapi["paths"].values())
    assert op_count == 79, f"Expected 79 OpenAPI ops, found {op_count}"

    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    for tok in ["POST /api/eval/token", "40 / 40", "15 / 15", "79", "pnpm dev", "docs/ARCHITECTURE.md", "docs/EVALUATION.md"]:
        assert tok in readme, f"README.md missing {tok}"

    arch = (ROOT / "docs/ARCHITECTURE.md").read_text(encoding="utf-8")
    for tok in ["Six-System Architecture", "ADR-001", "ADR-007", "7-Component Orchestrated Agent", "Vercel", "Persistent Node"]:
        assert tok in arch, f"docs/ARCHITECTURE.md missing {tok}"

    api_md = (ROOT / "docs/API.md").read_text(encoding="utf-8")
    for tok in ["`79`", "/api/ready", "/api/restaurants/contextual", "/api/admin/overview", "/api/eval/token", "/api/orders/preview", "/api/group-orders"]:
        assert tok in api_md, f"docs/API.md missing {tok}"

    mcp_md = (ROOT / "docs/MCP.md").read_text(encoding="utf-8")
    for tok in ["Streamable HTTP", "search_restaurants", "cancel_order", "Production Connection & Verification Checklist"]:
        assert tok in mcp_md, f"docs/MCP.md missing {tok}"

    sec_md = (ROOT / "docs/SECURITY.md").read_text(encoding="utf-8")
    for tok in ["assertProductionStartupConfig", "scan_secrets.py", "EXTRA-01", "DIETARY"]:
        assert tok.lower() in sec_md.lower(), f"docs/SECURITY.md missing {tok}"

    eval_md = (ROOT / "docs/EVALUATION.md").read_text(encoding="utf-8")
    for tok in ["40 / 40", "15 / 15", "FA-01", "FA-04", "official-40-intents.report.json", "adversarial-15-security.report.json"]:
        assert tok in eval_md, f"docs/EVALUATION.md missing {tok}"

    contract = json.loads((ROOT / "contracts/documentation.contract.json").read_text(encoding="utf-8"))
    assert len(contract["six_required_documents"]) == 6
    assert contract["verified_cross_document_metrics"]["openapi_operations"] == 79

    print("[PASS] Twiggy Genie Step 12.3 final documentation suite validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
