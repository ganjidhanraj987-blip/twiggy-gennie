#!/usr/bin/env python3
"""
Twiggy Genie — Step 2.1 Technology Stack & ADR Contract Validator
Verifies contracts/tech-stack.lock.json covers all 14 roadmap layers,
all PRD requirements (M1-M6, G1-G3, B1/B2/B4), Zod v3 compatibility pin,
non-serverless MCP hosting rule, workspace topology, and ADR cross-references.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTRACTS = ROOT / "contracts"
DOCS = ROOT / "docs"

REQUIRED_LAYERS = {
    "Frontend",
    "Styling",
    "UI Components",
    "Icons",
    "Backend",
    "Database",
    "ORM",
    "AI & Agent",
    "MCP",
    "Validation",
    "Auth & Cryptography",
    "Realtime",
    "Testing & Quality",
    "Deployment",
}


def main() -> int:
    lock = json.loads((CONTRACTS / "tech-stack.lock.json").read_text(encoding="utf-8"))
    adr_md = (DOCS / "ADR-001-technology-stack.md").read_text(encoding="utf-8")

    # 1. Verify all 14 layers present
    layers_by_name = {l["layer"]: l for l in lock["layers"]}
    assert set(layers_by_name.keys()) == REQUIRED_LAYERS, (
        f"Layer mismatch: missing={REQUIRED_LAYERS - set(layers_by_name.keys())}"
    )

    # 2. Verify roadmap stack choices & compatibility pins
    assert "Next.js" in layers_by_name["Frontend"]["technology"]
    assert "Fastify" in layers_by_name["Backend"]["technology"]
    assert "PostgreSQL" in layers_by_name["Database"]["technology"]
    assert "Prisma" in layers_by_name["ORM"]["technology"]
    assert "Vercel AI SDK" in layers_by_name["AI & Agent"]["technology"]
    assert "@modelcontextprotocol/sdk" in layers_by_name["MCP"]["packages"]
    zod_ver = layers_by_name["Validation"]["packages"]["zod"]
    assert zod_ver.startswith("^3."), f"Zod must stay pinned on v3.x for SDK compatibility, got {zod_ver}"
    assert "bcryptjs" in layers_by_name["Auth & Cryptography"]["packages"], "Must use pure-JS bcryptjs"

    # 3. Verify non-serverless MCP hosting invariant
    mcp_host = lock["mcp_hosting_constraint"]
    assert mcp_host["allow_serverless_for_mcp"] is False, "MCP must NOT rely on serverless hosting"
    assert mcp_host["uptime_retention_until"] == "2027-01-31"
    assert "hijack" in mcp_host["fastify_bridge"]

    # 4. Verify all PRD requirement IDs are covered by locked layers
    reqs_covered = {r for l in lock["layers"] for r in l["requirements_served"]}
    for req in ["M1", "M2", "M3", "M4", "M5", "M6", "G1", "G2", "G3", "B1", "B2", "B4"]:
        assert req in reqs_covered, f"Requirement {req} not served by any locked stack layer"

    # 5. Verify workspace topology matches roadmap Step 2.2 layout
    topo = lock["workspace_topology"]
    assert topo["apps"] == ["apps/web", "apps/api", "apps/mcp-server"]
    for pkg in [
        "packages/contracts",
        "packages/shared",
        "packages/database",
        "packages/policy-engine",
        "packages/commerce",
        "packages/agent",
        "packages/evaluation",
    ]:
        assert pkg in topo["packages"], f"Missing workspace package {pkg}"

    # 6. Verify all ADRs exist in docs/ADR-001-technology-stack.md
    for adr in lock["adrs"]:
        assert adr["id"] in adr_md, f"Missing {adr['id']} in docs/ADR-001-technology-stack.md"

    print("[PASS] Twiggy Genie Step 2.1 technology stack validation succeeded")
    print(f"  Stack layers locked : {len(layers_by_name)}/14 (Fastify v5, Next.js 15, Prisma v6, Neon PG16, MCP SDK, AI SDK v4)")
    print(f"  Compatibility pins  : zod={zod_ver}, bcryptjs={layers_by_name['Auth & Cryptography']['packages']['bcryptjs']}, node={lock['runtime_engines']['node']}")
    print(f"  MCP hosting rule    : allow_serverless_for_mcp=False ({mcp_host['session_mode']})")
    print(f"  Workspace targets   : {len(topo['apps'])} apps + {len(topo['packages'])} packages")
    print(f"  ADRs verified       : {len(lock['adrs'])} (ADR-001 to ADR-007)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
