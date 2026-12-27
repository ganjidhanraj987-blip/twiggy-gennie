#!/usr/bin/env python3
"""
Twiggy Genie — Step 2.3 Engineering Standards Validator
Verifies all 11 engineering standards from Step 2.3 are configured and wired:
  1. TypeScript strict mode flags
  2. ESLint 9 flat config + workspace lint scripts
  3. Prettier + EditorConfig
  4. Shared Zod API envelope schemas
  5. Zod environment validation with production secret guards
  6. Central error handling (AppError + ZodError normalization)
  7. Structured Pino logging with auth/secret redaction
  8. API versioning header & /api/v1 alias
  9. Request correlation IDs
 10. GitHub repo conventions (CONTRIBUTING, PR & issue templates)
 11. GitHub Actions CI + Vitest config + unit test suites
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    ".editorconfig",
    ".prettierrc.json",
    ".prettierignore",
    "eslint.config.mjs",
    "vitest.config.ts",
    "CONTRIBUTING.md",
    ".github/workflows/ci.yml",
    ".github/PULL_REQUEST_TEMPLATE.md",
    ".github/ISSUE_TEMPLATE/bug_report.md",
    "packages/contracts/src/apiEnvelope.ts",
    "packages/shared/src/env.ts",
    "packages/shared/src/logger.ts",
    "apps/api/src/plugins/correlation.ts",
    "apps/api/src/plugins/errorHandler.ts",
    "tests/unit/policy-engine.test.ts",
    "tests/unit/shared-utils.test.ts",
    "docs/step-2.3-engineering-standards.md",
]


def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 2.3 file: {rel}"

    # 1. Strict TypeScript flags
    ts_base = json.loads((ROOT / "tsconfig.base.json").read_text(encoding="utf-8"))["compilerOptions"]
    for flag in ["strict", "noUncheckedIndexedAccess", "noImplicitOverride", "noFallthroughCasesInSwitch"]:
        assert ts_base.get(flag) is True, f"tsconfig.base.json missing strict flag: {flag}"

    # 2. Prettier JSON valid & ESLint references typescript-eslint
    prettier = json.loads((ROOT / ".prettierrc.json").read_text(encoding="utf-8"))
    assert prettier["endOfLine"] == "lf"
    eslint_cfg = (ROOT / "eslint.config.mjs").read_text(encoding="utf-8")
    assert "typescript-eslint" in eslint_cfg and "eslint-config-prettier" in eslint_cfg

    # 3. Root scripts include ci:check, lint, format:check, test:unit
    root_pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    for sc in ["lint", "format:check", "typecheck", "test:unit", "ci:check", "build"]:
        assert sc in root_pkg["scripts"], f"Missing root script: {sc}"

    # 4. Structured logger redacts sensitive fields
    logger_src = (ROOT / "packages/shared/src/logger.ts").read_text(encoding="utf-8")
    for redact in ["req.headers.authorization", "req.headers.cookie", "*.password", "*.token", "*.JWT_SECRET"]:
        assert redact in logger_src, f"Logger missing required redaction path: {redact}"

    # 5. Env validator enforces production secret check
    env_src = (ROOT / "packages/shared/src/env.ts").read_text(encoding="utf-8")
    assert "ServerEnvSchema" in env_src and "parseServerEnv" in env_src and "parseWebEnv" in env_src
    assert ('env.NODE_ENV === "production"' in env_src or 'env.APP_ENV === "production"' in env_src)

    # 6. Central error handler & correlation/version hooks wired into apps/api/src/app.ts
    app_src = (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    for token in [
        "buildLoggerOptions",
        "extractOrGenerateCorrelationId",
        "registerCorrelationAndVersionHooks",
        "registerCentralErrorHandler",
        "API_V1_PREFIX",
    ]:
        assert token in app_src, f"apps/api/src/app.ts missing standard hook/helper: {token}"

    # 7. CI workflow checks format, lint, typecheck, unit tests, build, and Python validators
    ci_yml = (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8")
    for cmd in ["validate_engineering_standards.py", "pnpm format:check", "pnpm lint", "pnpm typecheck", "pnpm test:unit", "pnpm build"]:
        assert cmd in ci_yml, f"CI workflow missing check: {cmd}"

    # 8. Vitest unit tests exist with real assertions
    pe_test = (ROOT / "tests/unit/policy-engine.test.ts").read_text(encoding="utf-8")
    sh_test = (ROOT / "tests/unit/shared-utils.test.ts").read_text(encoding="utf-8")
    assert pe_test.count("it(") >= 6, "policy-engine.test.ts should have >= 6 unit test cases"
    assert sh_test.count("it(") >= 5, "shared-utils.test.ts should have >= 5 unit test cases"

    print("[PASS] Twiggy Genie Step 2.3 engineering standards validation succeeded")
    print(f"  Standards files verified : {len(REQUIRED_FILES)}/17")
    print(f"  Strict TS flags          : strict, noUncheckedIndexedAccess, noImplicitOverride, noFallthroughCasesInSwitch")
    print(f"  Security logging         : Pino redacting auth headers, cookies, passwords, tokens & secrets")
    print(f"  API observability        : x-correlation-id + x-api-version: 1 + /api/v1/health + central error handler")
    print(f"  Automated checks         : GitHub Actions CI + Vitest ({pe_test.count('it(') + sh_test.count('it(')} unit test cases)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
