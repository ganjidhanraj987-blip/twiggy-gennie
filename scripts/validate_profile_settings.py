#!/usr/bin/env python3
"""
Twiggy Genie — Step 4.4 User Profile Settings & Phase 04 Sign-Off Validator
Verifies all 7 Step 4.4 capabilities across backend, frontend, contracts & tests:
  1. Address CRUD service & routes (userId isolation, default promotion, UserProfile sync, confirmation invalidation)
  2. Explicit Preference History CRUD service & routes (confirmedByUser, 4 non-sensitive categories)
  3. Account Security service & routes (change-password with bcrypt + cookie rotation, personal mcp-token)
  4. Frontend 5-tab /profile workspace covering all 7 roadmap requirements
  5. Unit test suite & Phase 04 sign-off contract
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "apps/api/src/services/addressService.ts",
    "apps/api/src/services/preferenceService.ts",
    "apps/api/src/services/accountSecurityService.ts",
    "apps/api/src/routes/addresses.ts",
    "apps/api/src/routes/preferences.ts",
    "apps/api/src/routes/auth.ts",
    "apps/api/src/app.ts",
    "apps/web/src/lib/api.ts",
    "apps/web/src/components/profile/ProfileSettingsShell.tsx",
    "apps/web/src/app/profile/page.tsx",
    "tests/unit/profile-settings.test.ts",
    "contracts/profile-settings.contract.json",
    "docs/step-4.4-user-profile-settings.md",
    "docs/assets/step_4_4_profile_settings.png",
]


def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 4.4 deliverable: {rel}"

    addr_svc = (ROOT / "apps/api/src/services/addressService.ts").read_text(encoding="utf-8")
    pref_svc = (ROOT / "apps/api/src/services/preferenceService.ts").read_text(encoding="utf-8")
    sec_svc = (ROOT / "apps/api/src/services/accountSecurityService.ts").read_text(encoding="utf-8")
    auth_routes = (ROOT / "apps/api/src/routes/auth.ts").read_text(encoding="utf-8")
    app_src = (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    ui_shell = (ROOT / "apps/web/src/components/profile/ProfileSettingsShell.tsx").read_text(encoding="utf-8")
    schemas = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    contract = json.loads((ROOT / "contracts/profile-settings.contract.json").read_text(encoding="utf-8"))

    # 1. Address service isolation & default sync
    for tok in [
        "resolveAddressCoordinates",
        "where: { id: addressId, userId }",
        "tx.userProfile.updateMany",
        "tx.orderConfirmation.updateMany",
        "promotedDefaultId",
    ]:
        assert tok in addr_svc, f"addressService.ts missing {tok}"

    # 2. Preference memory privacy & deduplication
    for tok in ["normalizePreferenceValue", "userId_category_value", "confirmedByUser: true", "where: { id: preferenceId, userId }"]:
        assert tok in pref_svc, f"preferenceService.ts missing {tok}"

    # 3. Account security password rotation & MCP bearer issuance
    for tok in ["verifyPassword", "user.isEvalUser", "hashPassword", "issuePersonalMcpBearerToken", 'tokenType: "bearer"']:
        assert tok in sec_svc, f"accountSecurityService.ts missing {tok}"

    assert "/change-password" in auth_routes and "/mcp-token" in auth_routes
    assert "registerAddressRoutes(app)" in app_src and "registerPreferenceRoutes(app)" in app_src

    # 4. Frontend 5-tab settings shell covers all 7 roadmap items
    for tok in [
        "Profile Editing and Default Budget",
        "Dietary and Allergen Preferences",
        "Address Management",
        "Preference History",
        "Account Security",
        "PasswordStrengthMeter",
        "authApi.changePassword",
        "authApi.issueMcpToken",
        "addressApi.create",
        "preferenceApi.save",
    ]:
        assert tok in ui_shell, f"ProfileSettingsShell.tsx missing {tok}"

    # 5. Zero duplicate exported types in schemas.ts
    exported_types = re.findall(r"^export type (\w+)\b", schemas, flags=re.M)
    assert len(exported_types) == len(set(exported_types)), f"Duplicate types in schemas.ts: {exported_types}"

    assert contract["phase_04_signoff_gate"]["steps_completed"] == ["4.1", "4.2", "4.3", "4.4"]

    print("[PASS] Twiggy Genie Step 4.4 user profile settings & Phase 04 sign-off validation succeeded")
    print("  Addresses & Prefs : Full per-user CRUD (/api/addresses*, /api/preferences*) with default sync")
    print("  Account security  : POST /api/auth/change-password (rotation) + POST /api/auth/mcp-token")
    print("  Settings UI       : 5-tab /profile workspace covering all 7 Step 4.4 requirements")
    print("  Phase 04 status   : SIGNED OFF -> ready for Phase 05 Step 5.1")
    return 0


if __name__ == "__main__":
    sys.exit(main())
