# Step 4.4 — User Profile Settings & Phase 04 Sign-Off

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 04 (Authentication & User Management) → Step 4.4 (Final Step of Phase 04)  
**Machine-Readable Contract:** `contracts/profile-settings.contract.json`  
**Visual Architecture:** `docs/assets/step_4_4_profile_settings.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Deliver the complete per-user profile management experience (`/profile`) and supporting REST APIs covering all **7 required Step 4.4 capabilities**:

1. **Profile editing** (`name`, `phone`)
2. **Dietary preferences** (`veg`, `jain`, `eggetarian`, `nonveg`)
3. **Allergen preferences** (7 canonical allergens with alias normalization)
4. **Address management** (create, edit, set default, delete multiple saved addresses)
5. **Default budget** (slider, presets, exact input, `₹2,000` high-value guardrail)
6. **Preference history** (explicit user-confirmed cuisines, dishes, restaurants, spice levels)
7. **Account security** (password rotation with current-password verification + personal external MCP Bearer token generator)

## 2. Technical Architecture (Element 2)

- **Address Service (`apps/api/src/services/addressService.ts`):** Scopes every query by `userId`, resolves deterministic `CITY_CENTROIDS[city]` when `lat`/`lng` are omitted, maintains a single `isDefault = true` address per user, syncs default changes back into `user_profiles`, auto-promotes the most recent remaining address if a user deletes their default address, and invalidates active unconsumed `order_confirmations`.
- **Preference Memory Service (`apps/api/src/services/preferenceService.ts`):** Enforces explicit `confirmedByUser: true` and strict `PreferenceCategory` (`cuisine | dish | restaurant | spice_level`) deduplicated by `@@unique([userId, category, value])` — never silently persisting inferred health/medical attributes.
- **Account Security Service (`apps/api/src/services/accountSecurityService.ts`):** Verifies current password via `bcryptjs`, blocks `isEvalUser` accounts, prevents reusing the same password, updates `passwordHash`, rotates the HTTP-only session cookie, and exposes `POST /api/auth/mcp-token` for connecting Claude Desktop, Cursor, or MCP Inspector directly to `/mcp`.

## 3. File & Folder Structure Added/Updated in Step 4.4 (Element 3)

- Shared contracts:
  - Updated `packages/contracts/src/constants.ts` (`DATASET_CUISINES`, `PREFERENCE_CATEGORIES`, `PREFERENCE_SOURCES`, `PROFILE_SETTINGS_TABS`)
  - Updated `packages/contracts/src/schemas.ts` (`CreateAddressRequestSchema`, `UpdateAddressRequestSchema`, `CreatePreferenceRequestSchema`, `ChangePasswordRequestSchema`, `McpTokenResponseSchema`)
- Backend (`apps/api`):
  - `apps/api/src/services/addressService.ts`, `preferenceService.ts`, `accountSecurityService.ts`
  - `apps/api/src/routes/addresses.ts`, `preferences.ts`
  - Updated `apps/api/src/routes/auth.ts` (`POST /change-password`, `POST /mcp-token`) & `apps/api/src/app.ts`
- Frontend (`apps/web`):
  - Updated `apps/web/src/lib/api.ts` (`addressApi`, `preferenceApi`, `authApi.changePassword`, `authApi.issueMcpToken`)
  - `apps/web/src/components/profile/ProfileSettingsShell.tsx` (5-tab settings workspace)
  - `apps/web/src/app/profile/page.tsx` & updated `apps/web/src/app/genie/page.tsx`
- Tests, contracts, visuals & validators:
  - `tests/unit/profile-settings.test.ts`, `contracts/profile-settings.contract.json`, `docs/assets/step_4_4_profile_settings.png`, `docs/step-4.4-user-profile-settings.md`, `scripts/validate_profile_settings.py`

## 4. API Contracts Added in Step 4.4 (Element 6)

| Method & Path                     |     Auth      | Rate Limit | Purpose                                                                           |
| :-------------------------------- | :-----------: | :--------: | :-------------------------------------------------------------------------------- |
| `GET /api/addresses`              | `requireAuth` |  200/min   | List authenticated user's saved delivery addresses                                |
| `POST /api/addresses`             | `requireAuth` |  200/min   | Create address (auto-defaults first address + syncs `UserProfile`)                |
| `PATCH /api/addresses/:id`        | `requireAuth` |  200/min   | Edit owned address + sync default if active                                       |
| `POST /api/addresses/:id/default` | `requireAuth` |  200/min   | Promote owned address to default + invalidate active confirmations                |
| `DELETE /api/addresses/:id`       | `requireAuth` |  200/min   | Delete owned address (auto-promotes replacement if default)                       |
| `GET /api/preferences`            | `requireAuth` |  200/min   | List confirmed preference history                                                 |
| `POST /api/preferences`           | `requireAuth` |  200/min   | Upsert explicit confirmed food preference (`cuisine/dish/restaurant/spice_level`) |
| `DELETE /api/preferences/:id`     | `requireAuth` |  200/min   | Delete owned preference                                                           |
| `POST /api/auth/change-password`  | `requireAuth` |   10/min   | Verify current password, update bcrypt hash, rotate cookie & token                |
| `POST /api/auth/mcp-token`        | `requireAuth` |   10/min   | Issue dedicated personal `tokenType: "bearer"` JWT for `/mcp` clients             |

_(All routes also mount under `/api/v1/*`.)_

## 5. Testing Commands & Acceptance Criteria (Element 9)

```powershell
# 1. Run Step 4.4 + monorepo validators
python scripts/validate_profile_settings.py
python scripts/validate_monorepo.py

# 2. Run formatting, lint, strict typecheck & unit tests
pnpm ci:check

# 3. Smoke test /profile across all 5 tabs locally
pnpm dev
# Visit http://localhost:3000/profile
```

## 6. Phase 04 Sign-Off & Next-Step Dependencies (Element 10)

- **Phase 04 Complete!** (Authentication, dual-channel sessions, protected routes, 6-step onboarding wizard, mandatory `POST /api/eval/token`, live `/mcp` Bearer auth, and full `/profile` settings workspace.)
- **Next Phase / Step (Phase 05 → Step 5.1 — Restaurant Discovery Service):** Build `packages/commerce` restaurant discovery service + `GET /api/restaurants` with city, search query, cuisine, vegetarian/Jain/allergen eligibility, price, rating, deterministic Haversine ETA filtering, open status, pagination, and sorting.
