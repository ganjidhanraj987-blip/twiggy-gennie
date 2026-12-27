#!/usr/bin/env python3
"""Twiggy Genie — Phase 07 · Step 7.1 Remote MCP Server Setup Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "apps/mcp-server/package.json",
    "apps/mcp-server/src/config.ts",
    "apps/mcp-server/src/auth.ts",
    "apps/mcp-server/src/errors.ts",
    "apps/mcp-server/src/registerMcpRoute.ts",
    "apps/mcp-server/src/server.ts",
    "apps/mcp-server/src/index.ts",
    "packages/database/prisma/sql/008_mcp_server_indexes.sql",
    "apps/web/src/components/developer/McpServerStatusCard.tsx",
    "contracts/mcp-server-setup.contract.json",
    "docs/MCP.md",
    "docs/step-7.1-mcp-server-setup.md",
    "docs/assets/step_7_1_mcp_server_setup.png",
    "tests/unit/mcp-server-setup.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 7.1 deliverable: {rel}"

    # 1. Verify official MCP SDK + Streamable HTTP + structured outputs + cleanup + RFC 6750 headers
    reg_ts = (ROOT / "apps/mcp-server/src/registerMcpRoute.ts").read_text(encoding="utf-8")
    err_ts = (ROOT / "apps/mcp-server/src/errors.ts").read_text(encoding="utf-8")
    auth_ts = (ROOT / "apps/mcp-server/src/auth.ts").read_text(encoding="utf-8")
    srv_ts = (ROOT / "apps/mcp-server/src/server.ts").read_text(encoding="utf-8")
    cfg_ts = (ROOT / "apps/mcp-server/src/config.ts").read_text(encoding="utf-8")

    for sym in [
        "McpServer",
        "StreamableHTTPServerTransport",
        "reply.hijack()",
        "MCP_INFO_PATH",
        "MCP_ENDPOINT_PATH",
        "sendMcpMethodNotAllowed",
        "sendMcpHttpAuthError",
        "sendSafePostHijackError",
        'reply.raw.on("close"',
    ]:
        assert sym in reg_ts, f"registerMcpRoute.ts missing {sym}"

    for sym in [
        "buildMcpToolSuccessResult",
        "buildMcpToolErrorResult",
        "structuredContent",
        "WWW-Authenticate",
        "buildJsonRpcErrorPayload",
        "sendSafePostHijackError",
    ]:
        assert sym in err_ts, f"errors.ts missing {sym}"

    for sym in ["assertMcpUserAuthorized", "createMcpExecutionContext", "authenticateMcpRequest", "verifyMcpBearerHeader"]:
        assert sym in auth_ts, f"auth.ts missing {sym}"

    for sym in ["@fastify/cors", "@fastify/helmet", "@fastify/rate-limit", "Mcp-Session-Id", "SIGINT", "SIGTERM"]:
        assert sym in srv_ts, f"server.ts missing {sym}"

    assert "resolveMcpServerConfig" in cfg_ts and "buildMcpServerInfo" in cfg_ts

    # 2. Verify all 8 mandatory tools registered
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
        assert f'"{tool}"' in reg_ts, f"MCP tool missing: {tool}"

    # 3. Verify PG covering indexes
    sql = (ROOT / "packages/database/prisma/sql/008_mcp_server_indexes.sql").read_text(encoding="utf-8")
    assert "idx_users_mcp_bearer_lookup" in sql and "idx_user_profiles_mcp_safety" in sql

    # 4. Verify OpenAPI parity & web mcpApi client
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert openapi["paths"]["/mcp/info"]["get"]["operationId"] == "getMcpServerInfo"
    assert "mcpApi" in (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")

    # 5. Verify zero duplicate exported types in schemas.ts
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # 6. Verify Step 7.1 contract
    contract = json.loads((ROOT / "contracts/mcp-server-setup.contract.json").read_text(encoding="utf-8"))
    assert contract["transport"] == "streamable-http"
    assert contract["endpoint"] == "/mcp"
    assert contract["auth"]["rejects_browser_session_cookies"] is True
    assert len(contract["registered_tools"]) == 8

    print("[PASS] Twiggy Genie Step 7.1 remote MCP server setup validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
