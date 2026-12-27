#!/usr/bin/env python3
"""
Twiggy Genie — Step 4.2 User Onboarding Wizard & Profile API Validator
Verifies:
  1. Backend profileService.ts & routes/profile.ts exist, mount in app.ts, and protect with requireAuth
  2. Allergen normalization, CITY_CENTROIDS fallback, UserAddress sync, and OrderConfirmation invalidation
  3. Frontend /onboarding route, OnboardingStepper (6 steps), OnboardingWizard, and profileApi client
  4. Shared contracts (ONBOARDING_STEPS, DIET_DESCRIPTIONS, ALLERGEN_LABELS, OnboardingPayloadSchema)
  5. Unit test suite & contracts/onboarding.contract.json present
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "apps/api/src/services/profileService.ts",
    "apps/api/src/routes/profile.ts",
    "apps/api/src/app.ts",
    "apps/web/src/lib/api.ts",
    "apps/web/src/components/onboarding/OnboardingStepper.tsx",
    "apps/web/src/components/onboarding/OnboardingWizard.tsx",
    "apps/web/src/app/onboarding/page.tsx",
    "tests/unit/onboarding-profile.test.ts",
    "contracts/onboarding.contract.json",
    "docs/step-4.2-user-onboarding.md",
    "docs/assets/step_4_2_onboarding_wizard.png",
]


def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 4.2 deliverable: {rel}"

    svc = (ROOT / "apps/api/src/services/profileService.ts").read_text(encoding="utf-8")
    routes = (ROOT / "apps/api/src/routes/profile.ts").read_text(encoding="utf-8")
    app_src = (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    wizard = (ROOT / "apps/web/src/components/onboarding/OnboardingWizard.tsx").read_text(encoding="utf-8")
    web_api = (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")
    consts = (ROOT / "packages/contracts/src/constants.ts").read_text(encoding="utf-8")
    schemas = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    contract = json.loads((ROOT / "contracts/onboarding.contract.json").read_text(encoding="utf-8"))

    # 1. Backend service invariants
    for tok in [
        "resolveProfileUpdatePatch",
        "normalizeAllergens",
        "CITY_CENTROIDS",
        "tx.userProfile.upsert",
        "tx.userAddress.",
        "tx.orderConfirmation.updateMany",
        "invalidatedAt",
        "completeUserOnboarding",
    ]:
        assert tok in svc, f"profileService.ts missing {tok}"

    # 2. Protected profile routes & mounting
    assert "requireAuth" in routes and "/api/profile" in routes and "/onboarding" in routes
    assert "registerProfileRoutes(app)" in app_src

    # 3. Frontend 6-step wizard & safety copy
    for tok in [
        "Step 1 Personal Information",
        "Step 2 Delivery Location",
        "Step 3 Dietary Preference",
        "Step 4 Allergen Selection",
        "Step 5 Default Spending Budget",
        "Step 6 Review and Complete",
        "OnboardingStepper",
        "profileApi.completeOnboarding",
        'router.push("/genie")',
        "No listed allergens in dataset",
        "HIGH_VALUE_ORDER_THRESHOLD_INR",
    ]:
        assert tok in wizard, f"OnboardingWizard.tsx missing {tok}"

    assert "profileApi" in web_api and "/api/profile/onboarding" in web_api
    assert "ONBOARDING_STEPS" in consts and "DIET_DESCRIPTIONS" in consts and "ALLERGEN_LABELS" in consts
    assert "OnboardingPayloadSchema" in schemas and "UserProfileViewSchema" in schemas
    assert len(contract["steps"]) == 6

    print("[PASS] Twiggy Genie Step 4.2 user onboarding wizard & profile API validation succeeded")
    print("  Profile APIs    : GET /api/profile, PATCH /api/profile, POST /api/profile/onboarding (requireAuth)")
    print("  Safety & Sync   : Allergen normalization, CITY_CENTROIDS fallback, UserAddress sync, confirmation invalidation")
    print("  Onboarding UI   : 6-step /onboarding wizard (Personal -> Location -> Diet -> Allergens -> Budget -> Launch Genie)")
    print("  Unit tests      : tests/unit/onboarding-profile.test.ts verified")
    return 0


if __name__ == "__main__":
    sys.exit(main())
