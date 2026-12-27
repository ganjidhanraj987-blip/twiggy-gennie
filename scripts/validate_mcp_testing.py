#!/usr/bin/env python3
"""Twiggy Genie — Phase 07 · Step 7.4 Remote MCP Testing Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "apps/mcp-server/src/testing/client.ts",
    "apps/mcp-server/src/testing/index.ts",
    "apps/mcp-server/src/registerMcpRoute.ts",
    "apps/mcp-server/src/server.ts",
    "apps/mcp-server/src/index.ts",
    "scripts/mcp-test-client.ts",
    "docs/mcp-clients/claude-desktop.config.json",
    "docs/mcp-clients/cursor.mcp.json",
    "docs/mcp-clients/mcp-inspector.config.json",
    "tests/integration/mcp-integration.test.ts",
    "apps/web/src/components/developer/McpClientTestingGuide.tsx",
    "contracts/mcp-testing.contract.json",
    "docs/MCP.md",
    "docs/step-7.4-mcp-testing.md",
    "docs/assets/step_7_4_mcp_testing.png",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 7.4 deliverable: {rel}"

    # 1. Verify standalone external MCP test client uses official MCP SDK Client + Streamable HTTP
    client_ts = (ROOT / "apps/mcp-server/src/testing/client.ts").read_text(encoding="utf-8")
    for sym in [
        "@modelcontextprotocol/sdk/client/index.js",
        "@modelcontextprotocol/sdk/client/streamableHttp.js",
        "provisionEvalBearerToken",
        "parseMcpToolResponse",
        "TwiggyMcpTestClient",
        "runSmokeJourney",
        "Authorization: `Bearer ${this.bearerToken}`",
    ]:
        assert sym in client_ts, f"testing/client.ts missing {sym}"

    # 2. Verify CLI test client script
    cli_ts = (ROOT / "scripts/mcp-test-client.ts").read_text(encoding="utf-8")
    assert "provisionEvalBearerToken" in cli_ts and "TwiggyMcpTestClient" in cli_ts

    # 3. Verify external client JSON templates are valid & use Bearer auth
    claude_cfg = json.loads((ROOT / "docs/mcp-clients/claude-desktop.config.json").read_text(encoding="utf-8"))
    cursor_cfg = json.loads((ROOT / "docs/mcp-clients/cursor.mcp.json").read_text(encoding="utf-8"))
    inspector_cfg = json.loads((ROOT / "docs/mcp-clients/mcp-inspector.config.json").read_text(encoding="utf-8"))
    assert claude_cfg["mcpServers"]["twiggy-genie"]["transport"] == "streamable-http"
    assert "Authorization" in claude_cfg["mcpServers"]["twiggy-genie"]["headers"]
    assert cursor_cfg["mcpServers"]["twiggy-genie"]["type"] == "streamableHttp"
    assert "Authorization" in cursor_cfg["mcpServers"]["twiggy-genie"]["headers"]
    assert inspector_cfg["transportType"] == "streamable-http"
    assert len(inspector_cfg["verificationChecklist"]) >= 5

    # 4. Verify automated live-HTTP integration suite covers all critical paths
    integ_ts = (ROOT / "tests/integration/mcp-integration.test.ts").read_text(encoding="utf-8")
    for tok in [
        "buildStandaloneMcpApp",
        "TwiggyMcpTestClient",
        "www-authenticate",
        "twiggy_session=",
        "HIGH_VALUE_CONFIRMATION_REQUIRED",
        "DIET_VIOLATION",
        "FORBIDDEN",
        "runSmokeJourney",
    ]:
        assert tok in integ_ts, f"mcp-integration.test.ts missing {tok}"

    # 5. Verify Vitest config & root package.json scripts
    vitest_cfg = (ROOT / "vitest.config.ts").read_text(encoding="utf-8")
    assert "tests/integration/**/*.test.ts" in vitest_cfg
    root_pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    for sc in ["test:integration", "test:mcp", "mcp:test-client", "mcp:inspector"]:
        assert sc in root_pkg["scripts"], f"package.json missing script: {sc}"

    # 6. Verify contract JSON
    contract = json.loads((ROOT / "contracts/mcp-testing.contract.json").read_text(encoding="utf-8"))
    assert contract["independent_of_genie_web_auth"] is True
    assert len(contract["testing_channels"]) == 5

    print("[PASS] Twiggy Genie Step 7.4 remote MCP testing validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
