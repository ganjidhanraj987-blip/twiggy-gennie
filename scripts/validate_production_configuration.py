#!/usr/bin/env python3
"""Twiggy Genie — Phase 12 · Step 12.2 Production Configuration Validator"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/shared/src/productionConfig.ts",
    "apps/api/src/app.ts",
    "apps/api/src/plugins/errorHandler.ts",
    "apps/api/src/server.ts",
    "scripts/db/backup-postgres.sh",
    "scripts/db/restore-postgres.sh",
    ".github/workflows/db-backup.yml",
    "scripts/scan_secrets.py",
    "contracts/production-configuration.contract.json",
    "docs/step-12.2-production-configuration.md",
    "docs/assets/step_12_2_production_configuration.png",
    "tests/unit/production-configuration.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 12.2 deliverable: {rel}"
        if rel.endswith(".ts") or rel.endswith(".json"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \\x08 in {rel}"

    # 1. Run zero-secret-leak scanner directly
    scan = subprocess.run([sys.executable, "scripts/scan_secrets.py"], cwd=ROOT, capture_output=True, text=True)
    assert scan.returncode == 0, f"Secret scanner failed:\n{scan.stdout}\n{scan.stderr}"

    # 2. Verify all 10 production controls & startup fail-fast guard
    pc_ts = (ROOT / "packages/shared/src/productionConfig.ts").read_text(encoding="utf-8")
    for tok in [
        "PRODUCTION_RATE_LIMIT_POLICIES",
        "DATABASE_BACKUP_STRATEGY",
        "resolveCorsOrigins",
        "evaluateProductionReadinessConfig",
        "assertProductionStartupConfig",
    ]:
        assert tok in pc_ts, f"productionConfig.ts missing {tok}"

    srv_ts = (ROOT / "apps/api/src/server.ts").read_text(encoding="utf-8")
    assert "assertProductionStartupConfig(" in srv_ts and "unhandledRejection" in srv_ts and "uncaughtException" in srv_ts

    err_ts = (ROOT / "apps/api/src/plugins/errorHandler.ts").read_text(encoding="utf-8")
    assert "dispatchProductionErrorAlert" in err_ts and "ERROR_ALERT_WEBHOOK_URL" in err_ts

    app_ts = (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    assert "resolveCorsOrigins(" in app_ts and "x-ratelimit-limit" in app_ts

    # 3. Verify backup & restore scripts safety invariants
    bk = (ROOT / "scripts/db/backup-postgres.sh").read_text(encoding="utf-8")
    rs = (ROOT / "scripts/db/restore-postgres.sh").read_text(encoding="utf-8")
    assert "pg_dump" in bk and "sha256sum" in bk
    assert "pg_restore" in rs and "--confirm-restore" in rs and "sha256sum -c" in rs

    # 4. Verify contract JSON
    contract = json.loads((ROOT / "contracts/production-configuration.contract.json").read_text(encoding="utf-8"))
    assert len(contract["ten_production_controls"]) == 10
    assert contract["secret_hygiene"]["zero_secrets_committed_verified"] is True

    print("[PASS] Twiggy Genie Step 12.2 production configuration validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
