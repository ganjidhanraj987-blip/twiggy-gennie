#!/usr/bin/env python3
"""Twiggy Genie — Phase 07 · Step 7.2 Eight MCP Tools Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "apps/mcp-server/src/tools/types.ts",
    "apps/mcp-server/src/tools/catalog.ts",
    "apps/mcp-server/src/tools/executors.ts",
    "apps/mcp-server/src/tools/index.ts",
    "apps/mcp-server/src/registerMcpRoute.ts",
    "apps/mcp-server/src/index.ts",
    "packages/commerce/src/cartService.ts",
    "apps/web/src/components/developer/McpToolsCatalogue.tsx",
    "contracts/mcp-eight-tools.contract.json",
    "docs/MCP.md",
    "docs/step-7.2-eight-mcp-tools.md",
    "docs/assets/step_7_2_eight_mcp_tools.png",
    "tests/unit/mcp-eight-tools.test.ts",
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
        assert (ROOT / rel).exists(), f"Missing Step 7.2 deliverable: {rel}"

    cat_ts = (ROOT / "apps/mcp-server/src/tools/catalog.ts").read_text(encoding="utf-8")
    exe_ts = (ROOT / "apps/mcp-server/src/tools/executors.ts").read_text(encoding="utf-8")
    reg_ts = (ROOT / "apps/mcp-server/src/registerMcpRoute.ts").read_text(encoding="utf-8")
    cart_ts = (ROOT / "packages/commerce/src/cartService.ts").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")

    # 1. Verify all 8 tools exist in catalog, executors, and MCP registration with annotations
    for tool in EIGHT_TOOLS:
        assert f'name: "{tool}"' in cat_ts, f"catalog.ts missing tool {tool}"
        assert f'case "{tool}":' in exe_ts, f"executors.ts missing dispatcher branch {tool}"
        assert f'"{tool}"' in reg_ts, f"registerMcpRoute.ts missing tool {tool}"
        assert f"MCP_TOOL_DEFINITION_MAP.{tool}.annotations" in reg_ts, f"Missing MCP annotations for {tool}"

    # 2. Verify Step 7.2 bug fixes & parity upgrades
    assert "export async function removeCartItemByDishId(" in cart_ts
    assert "removeCartItemByDishId" in exe_ts and "removeCartItemByDishId" in reg_ts
    assert "validateCartForCheckout" in exe_ts and "validateCartForCheckout" in reg_ts
    assert "computeOrderLifecycleProjection" in exe_ts and "computeOrderLifecycleProjection" in reg_ts

    # Verify SearchRestaurantsInputSchema has diet, vegOnly, excludeAllergens & sortBy
    sr_start = schemas_ts.index("export const SearchRestaurantsInputSchema =")
    sr_end = schemas_ts.index("export const GetMenuInputSchema =")
    sr_block = schemas_ts[sr_start:sr_end]
    for field in ["city:", "cuisine:", "diet:", "excludeAllergens:", "maxBudget:", "maxEtaMinutes:", "minRating:", "sortBy:"]:
        assert field in sr_block, f"SearchRestaurantsInputSchema missing {field}"

    # Verify zero duplicate exported types in schemas.ts
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # Verify Step 7.2 contract
    contract = json.loads((ROOT / "contracts/mcp-eight-tools.contract.json").read_text(encoding="utf-8"))
    assert contract["tool_count"] == 8
    assert [t["name"] for t in contract["tools"]] == EIGHT_TOOLS

    print("[PASS] Twiggy Genie Step 7.2 eight MCP tools validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
