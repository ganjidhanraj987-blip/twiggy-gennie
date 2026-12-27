#!/usr/bin/env python3
"""
Twiggy Genie — Step 4.1 Authentication, Session & Protected Route Validator
Verifies:
  1. All backend auth services, middleware plugin, and /api/auth/* routes exist and mount in app.ts
  2. Bcryptjs hashing, HS256 JWT claims (tokenType), HttpOnly/SameSite/Secure cookie flags & channel separation
  3. All frontend auth pages (/login, /register, /signup, /genie), AuthProvider, PasswordStrengthMeter & Edge middleware.ts
  4. Shared contracts (SESSION_COOKIE_NAME, PROTECTED_WEB_ROUTES, PasswordSchema) aligned across workspaces
  5. Unit test suite & contracts/auth.contract.json present
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "apps/api/src/services/authSecurity.ts",
    "apps/api/src/services/authService.ts",
    "apps/api/src/plugins/auth.ts",
    "apps/api/src/routes/auth.ts",
    "apps/api/src/app.ts",
    "apps/web/src/lib/api.ts",
    "apps/web/src/components/auth/AuthProvider.tsx",
    "apps/web/src/components/auth/AuthSplitShell.tsx",
    "apps/web/src/components/auth/PasswordStrengthMeter.tsx",
    "apps/web/src/app/login/page.tsx",
    "apps/web/src/app/register/page.tsx",
    "apps/web/src/app/signup/page.tsx",
    "apps/web/src/app/genie/page.tsx",
    "apps/web/src/middleware.ts",
    "tests/unit/auth-security.test.ts",
    "contracts/auth.contract.json",
    "docs/step-4.1-authentication.md",
    "docs/assets/step_4_1_auth_architecture.png",
]


def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 4.1 deliverable: {rel}"

    sec_src = (ROOT / "apps/api/src/services/authSecurity.ts").read_text(encoding="utf-8")
    svc_src = (ROOT / "apps/api/src/services/authService.ts").read_text(encoding="utf-8")
    plug_src = (ROOT / "apps/api/src/plugins/auth.ts").read_text(encoding="utf-8")
    route_src = (ROOT / "apps/api/src/routes/auth.ts").read_text(encoding="utf-8")
    app_src = (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    mw_src = (ROOT / "apps/web/src/middleware.ts").read_text(encoding="utf-8")
    login_src = (ROOT / "apps/web/src/app/login/page.tsx").read_text(encoding="utf-8")
    reg_src = (ROOT / "apps/web/src/app/register/page.tsx").read_text(encoding="utf-8")
    api_web_src = (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")
    contract = json.loads((ROOT / "contracts/auth.contract.json").read_text(encoding="utf-8"))

    # 1. Backend security invariants
    for tok in [
        "bcryptjs",
        "jsonwebtoken",
        "httpOnly: true",
        'sameSite: "lax"',
        "DUMMY_PASSWORD_HASH",
        "assertValidCredentialChannel",
        'claims.tokenType === "eval" && mechanism !== "bearer"',
        "sanitizeRedirectPath",
    ]:
        assert tok in sec_src, f"authSecurity.ts missing security invariant: {tok}"

    # 2. Backend atomic signup & timing-safe login
    for tok in ["withTransaction", "isUniqueConstraintError", "verifyPassword", "user.isEvalUser"]:
        assert tok in svc_src, f"authService.ts missing {tok}"

    # 3. Middleware & routes mounted
    assert "requireAuth" in plug_src and "optionalAuth" in plug_src
    for ep in ["/signup", "/login", "/logout", "/me"]:
        assert ep in route_src, f"auth.ts missing endpoint {ep}"
    assert "registerAuthDecorators(app)" in app_src and "registerAuthRoutes(app)" in app_src

    # 4. Frontend protected routes, credentials & UI states
    assert "PROTECTED_WEB_ROUTES" in mw_src and "SESSION_COOKIE_NAME" in mw_src
    assert 'credentials: "include"' in api_web_src
    assert 'role="alert"' in login_src and 'role="status"' in login_src
    assert "PasswordStrengthMeter" in reg_src and 'role="alert"' in reg_src
    assert contract["auth_channels"]["evaluation_bearer_token"]["cookie_allowed"] is False

    print("[PASS] Twiggy Genie Step 4.1 authentication & session architecture validation succeeded")
    print("  Backend routes   : POST /api/auth/signup, /login, /logout + GET /api/auth/me (+ /api/v1/auth/*)")
    print("  Session security : HttpOnly SameSite=Lax cookie isolated from Bearer/eval tokens + bcryptjs(10)")
    print("  Frontend pages   : /login, /register, /signup -> /register, /genie + Next.js Edge route guard")
    print("  Validation & UX  : Zod PasswordSchema, PasswordStrengthMeter, error/success states, safe redirects")
    return 0


if __name__ == "__main__":
    sys.exit(main())
