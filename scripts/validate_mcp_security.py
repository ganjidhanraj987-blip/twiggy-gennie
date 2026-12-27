#!/usr/bin/env python3
"""Twiggy Genie — Phase 07 · Step 7.5 Remote MCP Security & Phase 07 Sign-Off Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "tests/security/mcp-security.test.ts",
    "apps/mcp-server/src/auth.ts",
    "apps/mcp-server/src/testing/securityAudit.ts",
    "apps/mcp-server/src/testing/index.ts",
    "scripts/mcp-security-audit.ts",
    "apps/web/src/components/developer/McpSecurityTestMatrix.tsx",
    "contracts/mcp-security.contract.json",
    "docs/MCP.md",
    "docs/SECURITY.md",
    "docs/step-7.5-mcp-security-tests.md",
    "docs/assets/step_7_5_mcp_security_tests.png",
]

PHASE_07_CONTRACTS = [
    "contracts/mcp-server-setup.contract.json",
    "contracts/mcp-eight-tools.contract.json",
    "contracts/mcp-tool-contracts.json",
    "contracts/mcp-testing.contract.json",
    "contracts/mcp-security.contract.json",
]

def main() -> int:
    for rel in REQUIRED_FILES + PHASE_07_CONTRACTS:
        assert (ROOT / rel).exists(), f"Missing Step 7.5 / Phase 07 deliverable: {rel}"

    sec_test = (ROOT / "tests/security/mcp-security.test.ts").read_text(encoding="utf-8")
    auth_ts = (ROOT / "apps/mcp-server/src/auth.ts").read_text(encoding="utf-8")
    audit_ts = (ROOT / "apps/mcp-server/src/testing/securityAudit.ts").read_text(encoding="utf-8")
    cli_ts = (ROOT / "scripts/mcp-security-audit.ts").read_text(encoding="utf-8")
    ci_yml = (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8")

    # 1. Verify all 9 mandatory Step 7.5 vectors are covered in tests/security/mcp-security.test.ts
    for tok in [
        "Vector 1",
        "Vector 2",
        "Vector 3",
        "Vector 4",
        "Vector 5",
        "Vector 6",
        "Vector 7",
        "Vector 8",
        "Vector 9",
        "verifyConfirmationRecord",
        "verifyMcpBearerHeader",
        "TOKEN_EXPIRED",
        "CONFIRMATION_ALREADY_USED",
        "CONFIRMATION_INVALID_OR_EXPIRED",
        "CART_MODIFIED_AFTER_PREVIEW",
        "VALIDATION_ERROR",
        "FORBIDDEN",
        "alg",
        "twiggy_session=",
    ]:
        assert tok in sec_test, f"mcp-security.test.ts missing {tok}"

    # 2. Verify auth hardening for TokenExpiredError & malformed whitespace Bearer tokens
    assert "jwt.TokenExpiredError" in auth_ts and "TOKEN_EXPIRED" in auth_ts

    # 3. Verify live security audit runner & CLI
    assert "runLiveMcpSecurityAudit" in audit_ts and "MCP_SECURITY_TEST_VECTORS" in audit_ts
    assert "runLiveMcpSecurityAudit" in cli_ts

    # 4. Verify CI runs pnpm test:security & validate_mcp_security.py
    assert "pnpm test:security" in ci_yml and "validate_mcp_security.py" in ci_yml

    # 5. Verify Phase 07 Sign-Off contract
    contract = json.loads((ROOT / "contracts/mcp-security.contract.json").read_text(encoding="utf-8"))
    assert contract["phase_signoff"] is True
    assert len(contract["mandatory_security_vectors"]) == 9
    assert contract["phase_07_completed_steps"] == ["7.1", "7.2", "7.3", "7.4", "7.5"]

    print("[PASS] Twiggy Genie Step 7.5 remote MCP security & Phase 07 sign-off validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
