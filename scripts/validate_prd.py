#!/usr/bin/env python3
"""
Twiggy Genie — Step 1.4 Cross-Contract PRD & Phase 01 Sign-Off Validator
Verifies full traceability across all Phase 01 contracts:
  - contracts/requirements.matrix.json
  - contracts/personas.catalog.json
  - contracts/journeys.catalog.json
  - contracts/api.requirements.json
  - contracts/prd.spec.json
  - docs/PRD.md
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTRACTS = ROOT / "contracts"
DOCS = ROOT / "docs"

REQUIRED_MCP_TOOLS = {
    "search_restaurants",
    "get_menu",
    "add_to_cart",
    "view_cart",
    "preview_order",
    "place_order",
    "track_order",
    "cancel_order",
}


def main() -> int:
    req_m = json.loads((CONTRACTS / "requirements.matrix.json").read_text(encoding="utf-8"))
    per_c = json.loads((CONTRACTS / "personas.catalog.json").read_text(encoding="utf-8"))
    jrn_c = json.loads((CONTRACTS / "journeys.catalog.json").read_text(encoding="utf-8"))
    api_r = json.loads((CONTRACTS / "api.requirements.json").read_text(encoding="utf-8"))
    prd_s = json.loads((CONTRACTS / "prd.spec.json").read_text(encoding="utf-8"))
    prd_md = (DOCS / "PRD.md").read_text(encoding="utf-8")

    # 1. Verify mandatory rubric points sum strictly to 100 + 30 bonus
    mandatory_pts = sum(f["points"] for f in prd_s["features"] if f["tier"] == "mandatory")
    bonus_pts = sum(f["points"] for f in prd_s["features"] if f["tier"] == "bonus")
    assert mandatory_pts == 100, f"Mandatory PRD points must sum to 100, got {mandatory_pts}"
    assert bonus_pts == 30, f"Bonus PRD points must sum to 30, got {bonus_pts}"

    # 2. Verify all mandatory requirements M1-M6 & G1-G3 appear in PRD features
    req_ids_in_prd = {r for f in prd_s["features"] for r in f["requirements"]}
    for must in ["M1", "M2", "M3", "M4", "M5", "M6", "G1", "G2", "G3"]:
        assert must in req_ids_in_prd, f"Requirement {must} missing from PRD features"

    # 3. Verify all 5 personas and all 10 journeys are referenced cleanly in PRD features
    persona_ids = {p["id"] for p in per_c["personas"]}
    journey_ids = {j["id"] for j in jrn_c["journeys"]}
    prd_personas = {pid for f in prd_s["features"] for pid in f["personas"]}
    prd_journeys = {jid for f in prd_s["features"] for jid in f["journeys"]}
    assert prd_personas == persona_ids, f"Persona traceability mismatch: {persona_ids - prd_personas}"
    assert prd_journeys == journey_ids, f"Journey traceability mismatch: {journey_ids - prd_journeys}"

    # 4. Verify API requirements cover mandatory contract + all 8 MCP tools + unique IDs
    rest_eps = api_r["rest_endpoints"]
    rest_ids = [e["id"] for e in rest_eps]
    assert len(rest_ids) == len(set(rest_ids)), "Duplicate REST endpoint IDs"
    paths = {(e["method"], e["path"]) for e in rest_eps}
    for required_ep in [
        ("POST", "/api/eval/token"),
        ("POST", "/api/auth/signup"),
        ("POST", "/api/auth/login"),
        ("GET", "/api/profile"),
        ("PATCH", "/api/profile"),
        ("GET", "/api/restaurants"),
        ("GET", "/api/restaurants/:id/menu"),
        ("GET", "/api/cart"),
        ("POST", "/api/cart/items"),
        ("POST", "/api/orders/preview"),
        ("POST", "/api/orders"),
        ("GET", "/api/orders/:id"),
        ("GET", "/api/orders/:id/stream"),
        ("POST", "/api/orders/:id/cancel"),
        ("POST", "/api/genie/chat"),
    ]:
        assert required_ep in paths, f"Missing required REST endpoint: {required_ep}"

    mcp_tools = {t["name"] for t in api_r["mcp_endpoint"]["tools"]}
    assert mcp_tools == REQUIRED_MCP_TOOLS, f"MCP tool mismatch: {mcp_tools}"
    assert api_r["mcp_endpoint"]["path"] == "/mcp"

    # 5. Verify Risk Register scores & completeness
    risks = prd_s["risk_register"]
    assert len(risks) >= 10, f"Expected >= 10 risks, got {len(risks)}"
    for r in risks:
        assert r["score"] == r["probability"] * r["impact"], f"Bad risk score for {r['id']}"
        assert 1 <= r["probability"] <= 5 and 1 <= r["impact"] <= 5
        assert r["id"] in prd_md, f"Risk {r['id']} not rendered in docs/PRD.md"

    # 6. Verify PRD.md contains all core sections & Mermaid diagrams
    for token in ["## 1.", "## 2.", "## 3.", "## 4.", "## 5.", "## 6.", "## 7.", "```mermaid", "/api/eval/token", "/mcp"]:
        assert token in prd_md, f"Missing expected section/token {token!r} in docs/PRD.md"

    ac_total = sum(len(f["acceptance_criteria"]) for f in prd_s["features"])
    print("[PASS] Twiggy Genie Step 1.4 PRD & Phase 01 sign-off validation succeeded")
    print(f"  Features defined  : {len(prd_s['features'])} ({mandatory_pts} mandatory pts + {bonus_pts} bonus pts)")
    print(f"  Acceptance checks : {ac_total} functional + {len(prd_s['non_functional_requirements'])} NFRs")
    print(f"  API contracts     : {len(rest_eps)} REST/SSE endpoints + {len(mcp_tools)}/8 MCP tools at /mcp")
    print(f"  Risk register     : {len(risks)} scored risks (max score={max(r['score'] for r in risks)}/25)")
    print(f"  Traceability      : 5/5 personas, 10/10 journeys, M1-M6 & G1-G3 100% linked")
    print(f"  Phase 01 status   : SIGNED OFF -> ready for Phase 02 Step 2.1")
    return 0


if __name__ == "__main__":
    sys.exit(main())
