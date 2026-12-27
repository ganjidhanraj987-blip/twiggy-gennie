#!/usr/bin/env python3
"""Twiggy Genie — Chat 4 Interactive MCP Inspector Playground & Role-Gated Admin Console Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "apps/api/src/routes/admin.ts",
    "apps/web/src/components/developer/McpToolPlayground.tsx",
    "apps/web/src/app/developer/page.tsx",
    "apps/web/src/components/admin/AdminDashboardShell.tsx",
    "apps/web/src/app/admin/page.tsx",
    "contracts/mcp-playground-admin.contract.json",
    "docs/chat-4-mcp-playground-and-admin.md",
    "docs/assets/chat_4_mcp_playground_admin.png",
    "tests/unit/mcp-playground-and-admin.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Chat 4 deliverable: {rel}"
        if rel.endswith((".ts", ".tsx", ".json")):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \\x08 in {rel}"

    # 1. Verify Admin backend routes & role/ops-key security
    adm_api = (ROOT / "apps/api/src/routes/admin.ts").read_text(encoding="utf-8")
    for tok in [
        "isAuthorizedAdminRequest",
        "timingSafeEqual",
        "isEvalUser",
        "recordAdminAuditEvent",
        "`${prefix}/overview`",
        "`${prefix}/restaurants/:id/status`",
        "`${prefix}/dishes/:id/availability`",
        "`${prefix}/images`",
        "`${prefix}/audit-logs`",
    ]:
        assert tok in adm_api, f"apps/api/src/routes/admin.ts missing {tok}"

    app_ts = (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    assert "registerAdminRoutes(app)" in app_ts

    # 2. Verify Dark MCP Inspector Playground mounted on /developer
    dev_page = (ROOT / "apps/web/src/app/developer/page.tsx").read_text(encoding="utf-8")
    assert "<McpToolPlayground" in dev_page and "Live MCP Playground" in dev_page
    pg = (ROOT / "apps/web/src/components/developer/McpToolPlayground.tsx").read_text(encoding="utf-8")
    for tool in [
        "search_restaurants",
        "get_menu",
        "add_to_cart",
        "view_cart",
        "preview_order",
        "place_order",
        "track_order",
        "cancel_order",
    ]:
        assert f'"{tool}"' in pg, f"McpToolPlayground missing tool {tool}"
    assert "evalTokenApi.mint" in pg and "tools/list" in pg

    # 3. Verify WeEats Admin Console mounted on /admin & linked in Header
    adm_page = (ROOT / "apps/web/src/app/admin/page.tsx").read_text(encoding="utf-8")
    assert "<AdminDashboardShell" in adm_page
    adm_shell = (ROOT / "apps/web/src/components/admin/AdminDashboardShell.tsx").read_text(encoding="utf-8")
    for tok in ["RadialRing", "Order Performance", "6-City Kitchen Coverage", "TWIGGY_IMAGE_ASSETS", "ordersApi.simulateAdvance"]:
        assert tok in adm_shell, f"AdminDashboardShell missing {tok}"

    # 4. Verify OpenAPI parity (79 ops)
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    for ep in [
        "/api/admin/overview",
        "/api/admin/restaurants/{id}/status",
        "/api/admin/dishes/{id}/availability",
        "/api/admin/images",
        "/api/admin/audit-logs",
    ]:
        assert ep in openapi["paths"], f"docs/openapi.json missing {ep}"

    contract = json.loads((ROOT / "contracts/mcp-playground-admin.contract.json").read_text(encoding="utf-8"))
    assert contract["openapi_operations_total"] == 79

    print("[PASS] Twiggy Genie Chat 4 dark MCP playground & role-gated admin console validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
