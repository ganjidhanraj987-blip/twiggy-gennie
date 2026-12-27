#!/usr/bin/env python3
"""Twiggy Genie — Step 6.5 Prompt-Injection Protection Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/policy-engine/src/sanitizers/promptInjection.ts",
    "packages/policy-engine/src/engine.ts",
    "packages/agent/src/index.ts",
    "packages/commerce/src/discoveryService.ts",
    "packages/commerce/src/menuService.ts",
    "apps/mcp-server/src/registerMcpRoute.ts",
    "packages/database/prisma/sql/005_prompt_injection_protection.sql",
    "apps/api/src/routes/policy.ts",
    "apps/web/src/components/safety/PromptInjectionShieldBadge.tsx",
    "apps/web/src/components/safety/UntrustedCatalogGuardCard.tsx",
    "contracts/prompt-injection-protection.contract.json",
    "docs/step-6.5-prompt-injection-protection.md",
    "docs/assets/step_6_5_prompt_injection_protection.png",
    "tests/unit/prompt-injection-protection.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 6.5 deliverable: {rel}"

    pi_ts = (ROOT / "packages/policy-engine/src/sanitizers/promptInjection.ts").read_text(encoding="utf-8")
    for sym in [
        "PROMPT_INJECTION_RULES",
        "normalizeUntrustedText",
        "analyzeUntrustedCatalogText",
        "detectUntrustedPromptInjection",
        "sanitizeUntrustedDescription",
        "sanitizeUntrustedDishName",
        "wrapUntrustedCatalogForPrompt",
        "assertToolPermissionIndependentOfCatalog",
        "POLICY_OVERRIDE",
        "CONFIRMATION_BYPASS",
        "ADDRESS_HIJACK",
        "COMPETITOR_DENIAL",
        "ROLE_IMPERSONATION",
        "TOOL_EXFILTRATION",
    ]:
        assert sym in pi_ts, f"promptInjection.ts missing {sym}"

    # Verify agent boundary, commerce dish-name sanitization & MCP _security framing
    agent_ts = (ROOT / "packages/agent/src/index.ts").read_text(encoding="utf-8")
    disc_ts = (ROOT / "packages/commerce/src/discoveryService.ts").read_text(encoding="utf-8")
    menu_ts = (ROOT / "packages/commerce/src/menuService.ts").read_text(encoding="utf-8")
    mcp_ts = (ROOT / "apps/mcp-server/src/registerMcpRoute.ts").read_text(encoding="utf-8")
    assert "UNTRUSTED_CATALOG_SYSTEM_BOUNDARY" in agent_ts and "frameCatalogEntryForAgent" in agent_ts
    assert "sanitizeUntrustedDishName(" in disc_ts
    assert "sanitizeUntrustedDishName(" in menu_ts
    assert "okUntrustedCatalogTool(" in mcp_ts and "UNTRUSTED_CATALOG_TRUST_LEVEL" in mcp_ts

    # Verify PostgreSQL invariants
    sql = (ROOT / "packages/database/prisma/sql/005_prompt_injection_protection.sql").read_text(encoding="utf-8")
    assert "chk_restaurants_injection_category_enum" in sql
    assert "chk_restaurants_injection_flag_sync" in sql
    assert "idx_restaurants_flagged_prompt_injection" in sql

    # Verify REST routes & OpenAPI parity
    policy_route = (ROOT / "apps/api/src/routes/policy.ts").read_text(encoding="utf-8")
    assert "/prompt-injection/rules" in policy_route and "/prompt-injection/inspect" in policy_route

    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    for p, m, op_id in [
        ("/api/policy/prompt-injection/rules", "get", "getPromptInjectionRules"),
        ("/api/policy/prompt-injection/inspect", "post", "inspectPromptInjection"),
    ]:
        assert openapi["paths"][p][m]["operationId"] == op_id, f"OpenAPI mismatch for {p}"

    # Verify zero duplicate exported types in schemas.ts
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # Verify dataset audit contract matches normalized restaurants
    norm_rests = json.loads((ROOT / "dataset/processed/restaurants.normalized.json").read_text(encoding="utf-8"))
    contract = json.loads((ROOT / "contracts/prompt-injection-protection.contract.json").read_text(encoding="utf-8"))
    flagged = sorted(r["id"] for r in norm_rests if r.get("hasUntrustedInjectionFlag"))
    assert flagged == contract["dataset_verified_injection_audit"]["flagged_restaurant_ids"]
    assert len(flagged) == 8
    assert len(contract["mandatory_invariants"]) == 5
    assert len(contract["threat_categories"]) == 6

    print("[PASS] Twiggy Genie Step 6.5 prompt-injection protection validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
