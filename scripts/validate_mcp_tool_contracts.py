#!/usr/bin/env python3
"""Twiggy Genie — Phase 07 · Step 7.3 Formal MCP Tool Contracts Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/contracts/src/mcpToolContracts.ts",
    "packages/contracts/src/schemas.ts",
    "packages/contracts/src/index.ts",
    "apps/mcp-server/src/registerMcpRoute.ts",
    "apps/web/src/components/developer/McpToolContractExplorer.tsx",
    "contracts/mcp-tool-contracts.json",
    "docs/MCP.md",
    "docs/step-7.3-mcp-tool-contracts.md",
    "docs/assets/step_7_3_mcp_tool_contracts.png",
    "tests/unit/mcp-tool-contracts.test.ts",
]

EIGHT_TOOLS = [
    "search_restaurants",
    "get_menu",
    "add_to_cart",
    "view_cart",
    "preview_order",
    "place_order",
    "track_order",
    "cancel_order",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 7.3 deliverable: {rel}"

    contracts_ts = (ROOT / "packages/contracts/src/mcpToolContracts.ts").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    reg_ts = (ROOT / "apps/mcp-server/src/registerMcpRoute.ts").read_text(encoding="utf-8")
    web_api = (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")
    contract_json = json.loads((ROOT / "contracts/mcp-tool-contracts.json").read_text(encoding="utf-8"))

    # 1. Verify all 8 tools present in TypeScript & JSON contracts with all 9 dimensions
    assert contract_json["toolCount"] == 8
    assert [t["toolName"] for t in contract_json["tools"]] == EIGHT_TOOLS
    for t in contract_json["tools"]:
        for key in [
            "toolName",
            "description",
            "requiredParameters",
            "optionalParameters",
            "outputRequiredFields",
            "possibleErrorCodes",
            "authorization",
            "policyValidation",
        ]:
            assert key in t, f"contracts/mcp-tool-contracts.json tool {t['toolName']} missing {key}"
        assert t["authorization"]["scheme"] == "Bearer"
        assert t["authorization"]["rejectsBrowserSessionCookies"] is True
        assert t["policyValidation"]["enforcedInBackendCode"] is True
        assert len(t["policyValidation"]["policyEngineValidators"]) >= 1

    for tool in EIGHT_TOOLS:
        assert f'toolName: "{tool}"' in contracts_ts, f"mcpToolContracts.ts missing {tool}"

    # 2. Verify live /mcp/contracts & /mcp/contracts/:toolName routes + OpenAPI parity
    assert "MCP_CONTRACTS_PATH" in reg_ts and "buildMcpToolContractsDocument()" in reg_ts
    assert "MCP_TOOL_CONTRACT_MAP" in reg_ts
    assert "contracts()" in web_api and "contractByTool(" in web_api

    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert openapi["paths"]["/mcp/contracts"]["get"]["operationId"] == "getMcpToolContracts"
    assert openapi["paths"]["/mcp/contracts/{toolName}"]["get"]["operationId"] == "getMcpToolContractByName"

    # 3. Verify all 8 output schemas defined & zero duplicate exported types in schemas.ts
    for out_schema in [
        "SearchRestaurantsOutputDataSchema",
        "GetMenuOutputDataSchema",
        "AddToCartOutputDataSchema",
        "ViewCartOutputDataSchema",
        "PreviewOrderOutputDataSchema",
        "PlaceOrderOutputDataSchema",
        "TrackOrderOutputDataSchema",
        "CancelOrderOutputDataSchema",
        "McpToolContractSchema",
        "McpToolContractsDocumentSchema",
    ]:
        assert f"export const {out_schema}" in schemas_ts, f"schemas.ts missing {out_schema}"

    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    print("[PASS] Twiggy Genie Step 7.3 formal MCP tool contracts validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
