# Step 4.2 — Multi-Step User Onboarding Wizard & Profile APIs

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 04 (Authentication & User Management) → Step 4.2  
**Machine-Readable Contract:** `contracts/onboarding.contract.json`  
**Visual Architecture:** `docs/assets/step_4_2_onboarding_wizard.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Build the complete 6-step user onboarding experience (`/onboarding`) backed by transactional profile APIs (`GET /api/profile`, `PATCH /api/profile`, `POST /api/profile/onboarding`):

1. **Personal information:** Full name, optional phone number, verified signed-in account context
2. **Location:** Selection from the 6 dataset cities + street address, label (`Home`/`Work`/`Hostel`/`Other`), PIN code, and deterministic city-centroid geo anchor
3. **Dietary preference:** Vegetarian, Jain, Eggetarian, or Non-vegetarian with explicit Veg-vs-Jain policy distinction
4. **Allergen selection:** Toggle any of the 7 canonical dataset allergens (`peanut`, `tree_nut`, `dairy`, `gluten`, `egg`, `shellfish`, `soy`) with transparent dataset labeling notice
5. **Default budget:** Interactive slider, quick presets (`₹250`–`₹1,200`), exact input (`₹100`–`₹50,000`), and `₹2,000` high-value double-confirmation notice
6. **Completion:** Review summary -> atomic save -> sync `AuthProvider` -> redirect directly into `/genie`

## 2. Technical Architecture (Element 2)

- **Single Transaction Persistence (`apps/api/src/services/profileService.ts`):**
  - `updateUserProfile()` executes inside `withTransaction()`, updating `users` (name/phone), upserting 1:1 `user_profiles`, synchronizing the user's `isDefault = true` `user_addresses` row, and invalidating all unconsumed `order_confirmations` whenever diet, allergens, city, address, coordinates, or budget change.
- **Deterministic Normalization (`resolveProfileUpdatePatch`):**
  - Maps all allergen aliases (`"Peanuts"`, `"Milk"`, `"Tree Nuts"`) into sorted canonical values via `normalizeAllergens()`.
  - Automatically resolves `CITY_CENTROIDS[city]` whenever a user switches city without providing explicit `lat`/`lng`.

## 3. File & Folder Structure Added/Updated in Step 4.2 (Element 3)

- Shared contracts:
  - Updated `packages/contracts/src/constants.ts` (`ONBOARDING_STEPS`, `BUDGET_PRESETS_INR`, `DIET_DESCRIPTIONS`, `ALLERGEN_LABELS`)
  - Updated `packages/contracts/src/schemas.ts` (`UpdateProfileRequestSchema`, `OnboardingPayloadSchema`, `UserProfileViewSchema`, `UpdateProfileResponseSchema`)
- Backend (`apps/api`):
  - `apps/api/src/services/profileService.ts` — Pure `resolveProfileUpdatePatch`, `getUserProfile`, `updateUserProfile`, `completeUserOnboarding`
  - `apps/api/src/routes/profile.ts` — `GET /api/profile`, `PATCH /api/profile`, `POST /api/profile/onboarding` (+ `/api/v1/profile*` aliases)
  - Updated `apps/api/src/app.ts` to mount `registerProfileRoutes(app)`
- Frontend (`apps/web`):
  - Updated `apps/web/src/lib/api.ts` (`profileApi`)
  - `apps/web/src/components/onboarding/OnboardingStepper.tsx` — 6-step visual progress bar & jumpable step rail
  - `apps/web/src/components/onboarding/OnboardingWizard.tsx` — Interactive 6-step client wizard pre-populated from `GET /api/profile`
  - `apps/web/src/app/onboarding/page.tsx` — Protected `/onboarding` route
- Tests, contracts, visuals & validators:
  - `tests/unit/onboarding-profile.test.ts`, `contracts/onboarding.contract.json`, `docs/assets/step_4_2_onboarding_wizard.png`, `docs/step-4.2-user-onboarding.md`, `scripts/validate_onboarding.py`

## 4. API Contracts (Element 6)

| Method & Path                  |     Auth      | Request Body                   | Response (`200`)                                                                                                               |
| :----------------------------- | :-----------: | :----------------------------- | :----------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/profile`             | `requireAuth` | —                              | `UserProfileView` (`userId, name, email, phone, diet, allergens, city, address, lat, lng, defaultBudget, onboardingCompleted`) |
| `PATCH /api/profile`           | `requireAuth` | Partial `UpdateProfileRequest` | `{ profile: UserProfileView, invalidatedConfirmations: number }`                                                               |
| `POST /api/profile/onboarding` | `requireAuth` | Full `OnboardingPayload`       | `{ profile: UserProfileView (onboardingCompleted: true), invalidatedConfirmations }`                                           |

## 5. Security & Edge Cases Handled (Element 8)

- Partial coordinate spoofing (`lat` without `lng`) rejected by Zod `.refine(...)`.
- Changing diet, allergens, city, address, coordinates, or default budget immediately invalidates active unconsumed `OrderConfirmation` rows (`invalidatedAt = now()`) so a stale checkout preview cannot bypass updated dietary/allergen protection.
- Route `/onboarding` is protected by both Next.js Edge middleware (`twiggy_session` cookie) and Fastify `requireAuth`.

## 6. Testing Commands & Acceptance Criteria (Element 9)

```powershell
# 1. Run Step 4.2 + monorepo integrity validators
python scripts/validate_onboarding.py
python scripts/validate_monorepo.py

# 2. Run formatting, lint, strict typecheck & unit tests (including onboarding-profile.test.ts)
pnpm ci:check

# 3. Smoke-test end-to-end onboarding locally
pnpm dev
# Register at http://localhost:3000/register -> completes 6 steps on /onboarding -> opens /genie
```

## 7. Next-Step Dependencies (Element 10)

- **Next Step (Step 4.3 — Evaluation Token Endpoint):** Implement the exact mandatory competition endpoint `POST /api/eval/token` (`{ diet, allergens, city, budget? } -> { token }`) creating a fresh isolated eval user + profile + cart and issuing a `tokenType: "eval"` Bearer JWT accepted by both `/api/*` and the remote `/mcp` server.
