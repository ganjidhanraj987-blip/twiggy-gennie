#!/usr/bin/env python3
"""Twiggy Genie — Phase 12 · Step 12.1 Deployment Architecture Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/shared/src/deployment.ts",
    "packages/shared/src/logger.ts",
    "apps/api/src/app.ts",
    "apps/api/src/server.ts",
    "apps/web/vercel.json",
    "apps/web/next.config.ts",
    "Dockerfile.api",
    "Dockerfile.mcp",
    ".dockerignore",
    "railway.json",
    "render.yaml",
    "docker-compose.prod.yml",
    "scripts/verify-deployment.ts",
    ".github/workflows/deploy-verify.yml",
    "contracts/deployment-architecture.contract.json",
    "docs/step-12.1-deployment-architecture.md",
    "docs/assets/step_12_1_deployment_architecture.png",
    "tests/unit/deployment-architecture.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 12.1 deliverable: {rel}"
        if rel.endswith(".ts") or rel.endswith(".json"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    # 1. Verify persistent Node server socket tuning & graceful shutdown
    srv_ts = (ROOT / "apps/api/src/server.ts").read_text(encoding="utf-8")
    for tok in ["keepAliveTimeout", "headersTimeout", "requestTimeout = 0", "SIGTERM", "prisma.$disconnect()"]:
        assert tok in srv_ts, f"apps/api/src/server.ts missing {tok}"

    # 2. Verify /api/ready DB readiness probe & trustProxy
    app_ts = (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    assert "trustProxy: true" in app_ts and '"/api/ready"' in app_ts and "SELECT 1" in app_ts

    # 3. Verify Dockerfiles use non-root user & HEALTHCHECK
    for df in ["Dockerfile.api", "Dockerfile.mcp"]:
        txt = (ROOT / df).read_text(encoding="utf-8")
        assert "USER twiggy" in txt and "HEALTHCHECK" in txt and "node:22-alpine" in txt

    # 4. Verify Vercel, Railway & Render manifests
    vercel = json.loads((ROOT / "apps/web/vercel.json").read_text(encoding="utf-8"))
    assert vercel["framework"] == "nextjs" and len(vercel["headers"]) >= 1
    railway = json.loads((ROOT / "railway.json").read_text(encoding="utf-8"))
    assert railway["deploy"]["healthcheckPath"] == "/api/ready"
    render_yml = (ROOT / "render.yaml").read_text(encoding="utf-8")
    assert "Dockerfile.api" in render_yml and "healthCheckPath: /api/ready" in render_yml

    # 5. Verify deploy:verify script & OpenAPI /api/ready parity
    pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    assert "deploy:verify" in pkg["scripts"]
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert "/api/ready" in openapi["paths"]

    contract = json.loads((ROOT / "contracts/deployment-architecture.contract.json").read_text(encoding="utf-8"))
    assert len(contract["six_deployment_targets"]) == 6
    assert contract["production_invariants"]["mcp_never_deployed_to_serverless"] is True

    print("[PASS] Twiggy Genie Step 12.1 deployment architecture validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
