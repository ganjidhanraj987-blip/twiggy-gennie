#!/usr/bin/env python3
"""
Twiggy Genie — Step 2.4 Development Environments & Credential Isolation Validator
Verifies:
  1. All 3 separated environment profiles (Local Dev, Staging/Test, Production) exist as *.example templates
  2. Zero real .env or .env.*.local files are accidentally tracked/packaged
  3. Distinct DB names/branches, distinct secret placeholders, TLS/HTTPS in staging & production
  4. Web env templates never expose backend-only secrets (DATABASE_URL, JWT_SECRET, COOKIE_SECRET, LLM keys)
  5. .gitignore enforces deny-by-default .env rules + *.example allowlist
  6. Unit tests in tests/unit/environments.test.ts and envLoader.ts exist
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_TEMPLATES = [
    ".env.development.example",
    ".env.test.example",
    ".env.staging.example",
    ".env.production.example",
    "apps/web/.env.development.example",
    "apps/web/.env.staging.example",
    "apps/web/.env.production.example",
]

BACKEND_ONLY_SECRETS = [
    "DATABASE_URL",
    "DIRECT_URL",
    "JWT_SECRET",
    "COOKIE_SECRET",
    "GOOGLE_GENERATIVE_AI_API_KEY",
    "GROQ_API_KEY",
    "OPENROUTER_API_KEY",
]


def parse_env_file(path: Path) -> dict[str, str]:
    data: dict[str, str] = {}
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        data[k.strip()] = v.strip().strip('"').strip("'")
    return data


def main() -> int:
    # 1. Verify required files exist
    for rel in [
        *REQUIRED_TEMPLATES,
        "docker-compose.yml",
        "scripts/db/init-local-dbs.sql",
        "scripts/bootstrap-env.mjs",
        "packages/shared/src/envLoader.ts",
        "contracts/environments.contract.json",
        "tests/unit/environments.test.ts",
        "docs/step-2.4-development-environments.md",
    ]:
        assert (ROOT / rel).exists(), f"Missing Step 2.4 deliverable: {rel}"

    # 2. Verify NO real secret .env files are packaged in STEP_MANIFEST.json or committed
    manifest_p = ROOT / "STEP_MANIFEST.json"
    packaged_paths = set()
    if manifest_p.exists():
        packaged_paths = {e["path"] for e in json.loads(manifest_p.read_text(encoding="utf-8")).get("files", [])}
    local_gitignored_ok = {".env", ".env.development.local", ".env.test.local", "apps/web/.env.local", "packages/database/.env"}
    for p in ROOT.rglob(".env*"):
        if any(part in ("node_modules", ".next", "dist") for part in p.parts):
            continue
        if p.name.endswith(".example"):
            continue
        rel = p.relative_to(ROOT).as_posix()
        if rel in packaged_paths or rel not in local_gitignored_ok:
            raise AssertionError(f"Real secret env file must NEVER be packaged/committed: {rel}")

    # 3. Verify .gitignore denies .env.* and allowlists *.example
    gi = (ROOT / ".gitignore").read_text(encoding="utf-8")
    for rule in [".env", ".env.*", "!.env.*.example"]:
        assert rule in gi, f".gitignore missing required secret guard: {rule}"

    # 4. Parse all 4 server templates & verify strict DB & secret separation
    dev_env = parse_env_file(ROOT / ".env.development.example")
    test_env = parse_env_file(ROOT / ".env.test.example")
    stg_env = parse_env_file(ROOT / ".env.staging.example")
    prod_env = parse_env_file(ROOT / ".env.production.example")

    db_urls = [dev_env["DATABASE_URL"], test_env["DATABASE_URL"], stg_env["DATABASE_URL"], prod_env["DATABASE_URL"]]
    assert len(set(db_urls)) == 4, "All 4 environment templates must use distinct DATABASE_URLs"

    jwt_secrets = [dev_env["JWT_SECRET"], test_env["JWT_SECRET"], stg_env["JWT_SECRET"], prod_env["JWT_SECRET"]]
    cookie_secrets = [dev_env["COOKIE_SECRET"], test_env["COOKIE_SECRET"], stg_env["COOKIE_SECRET"], prod_env["COOKIE_SECRET"]]
    assert len(set(jwt_secrets + cookie_secrets)) == 8, "Every environment must have distinct JWT_SECRET and COOKIE_SECRET placeholders"

    # Staging & Production require sslmode=require and https://
    for name, cfg in [("staging", stg_env), ("production", prod_env)]:
        assert "sslmode=require" in cfg["DATABASE_URL"], f"{name} DATABASE_URL must require SSL"
        assert cfg["PUBLIC_API_URL"].startswith("https://"), f"{name} PUBLIC_API_URL must be HTTPS"
        assert cfg["PUBLIC_MCP_URL"].startswith("https://"), f"{name} PUBLIC_MCP_URL must be HTTPS"
        assert cfg["CORS_ORIGIN"].startswith("https://"), f"{name} CORS_ORIGIN must be HTTPS"

    assert stg_env["PUBLIC_MCP_URL"] != prod_env["PUBLIC_MCP_URL"], "Staging and Production MCP URLs must be distinct"
    assert test_env["LOG_LEVEL"] == "silent", "Test env should default LOG_LEVEL=silent"

    # 5. Ensure web templates NEVER leak backend-only secret keys
    for web_rel in [
        "apps/web/.env.development.example",
        "apps/web/.env.staging.example",
        "apps/web/.env.production.example",
    ]:
        web_cfg = parse_env_file(ROOT / web_rel)
        for forbidden in BACKEND_ONLY_SECRETS:
            assert forbidden not in web_cfg, f"Backend-only key {forbidden} leaked into {web_rel}"

    # 6. Verify contract JSON & Phase 02 sign-off
    contract = json.loads((ROOT / "contracts/environments.contract.json").read_text(encoding="utf-8"))
    assert len(contract["environments"]) == 3
    assert contract["phase_02_signoff_gate"]["steps_completed"] == ["2.1", "2.2", "2.3", "2.4"]

    print("[PASS] Twiggy Genie Step 2.4 development environments validation succeeded")
    print("  Environments separated : 3 (Local Dev, Staging/Test, Production) across 7 *.example templates")
    print("  Credential isolation   : 4 unique DB targets, 8 unique secret placeholders, 0 real .env files in repo")
    print("  Hosted transport rules : Staging & Production enforce sslmode=require + https:// API/MCP/CORS")
    print("  Frontend boundary      : 0 backend-only secrets present in apps/web/.env.*.example")
    print("  Phase 02 status        : SIGNED OFF -> ready for Phase 03 Step 3.1")
    return 0


if __name__ == "__main__":
    sys.exit(main())
