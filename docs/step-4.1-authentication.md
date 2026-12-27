# Step 4.1 — Authentication Pages, Secure Sessions & Middleware

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 04 (Authentication & User Management) → Step 4.1  
**Machine-Readable Contract:** `contracts/auth.contract.json`  
**Visual Architecture:** `docs/assets/step_4_1_auth_architecture.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Deliver a production-grade authentication and session layer across both the Fastify backend (`apps/api`) and Next.js App Router frontend (`apps/web`):

- Login, Registration, Logout, and Current Session (`/api/auth/me`)
- Bcrypt password hashing (`bcryptjs`, cost 10) with timing-safe verification
- Secure HTTP-only `SameSite=Lax` cookie sessions (`twiggy_session`) for browser users, strictly separated from `Authorization: Bearer` tokens used by MCP and evaluation clients
- Authentication middleware (`requireAuth`, `optionalAuth`) + Next.js Edge protected-route middleware (`apps/web/src/middleware.ts`)
- Account validation (`SignupRequestSchema`, `LoginRequestSchema`, live password strength meter), error banners, loading states, and success redirects

## 2. Technical Architecture (Element 2)

- **Dual-Channel Credential Separation:**
  - Browser clients receive an HTTP-only cookie (`twiggy_session`) containing an HS256 JWT with `tokenType: "session"`, plus a separate `token` (`tokenType: "bearer"`) in JSON for API/MCP tooling.
  - Evaluation tokens (`tokenType: "eval"`, issued in Step 4.3) are strictly rejected if supplied via a browser cookie (`assertValidCredentialChannel`) and eval-only accounts are blocked from password login.
- **Atomic Registration (`authService.ts`):** `registerUser()` creates `User`, default `UserProfile` (Bengaluru centroid, `onboardingCompleted: false`), and an isolated `Cart` (`version: 1`) inside a single `withTransaction()` boundary.
- **Zero-Enumeration Login:** When an email does not exist, `verifyPassword()` executes a dummy `bcryptjs.compare` before returning a generic `401 Invalid email or password`.

## 3. File & Folder Structure Added/Updated in Step 4.1 (Element 3)

- Shared contracts:
  - Updated `packages/contracts/src/constants.ts` (`SESSION_COOKIE_NAME`, `AUTH_TOKEN_TYPES`, `PROTECTED_WEB_ROUTES`)
  - Updated `packages/contracts/src/schemas.ts` (`PasswordSchema`, `SignupRequestSchema`, `AuthUserSummarySchema`, `AuthSessionResponseSchema`, `AuthMeResponseSchema`)
- Backend (`apps/api`):
  - `apps/api/src/services/authSecurity.ts` — Bcryptjs hashing, HS256 JWT signing/verification, cookie flag builders, channel separator, open-redirect sanitizer
  - `apps/api/src/services/authService.ts` — Atomic `registerUser`, constant-time `loginUser`, `getAuthenticatedUserSummary`
  - `apps/api/src/plugins/auth.ts` — `registerAuthDecorators`, `requireAuth`, `optionalAuth`
  - `apps/api/src/routes/auth.ts` — `/api/auth/*` + `/api/v1/auth/*` routes with `20 req/min` auth rate limit
  - Updated `apps/api/src/app.ts` to mount auth decorators & routes
- Frontend (`apps/web`):
  - `apps/web/src/lib/api.ts` — Typed `apiFetch` (`credentials: "include"`) & `authApi`
  - `apps/web/src/components/auth/AuthProvider.tsx` — Client session context
  - `apps/web/src/components/auth/AuthSplitShell.tsx` — Consumer split-screen auth shell (Forest/Mint/Cream/Charcoal)
  - `apps/web/src/components/auth/PasswordStrengthMeter.tsx` — Live 4-rule password strength feedback
  - `apps/web/src/app/login/page.tsx`, `register/page.tsx`, `signup/page.tsx`, `genie/page.tsx`
  - `apps/web/src/middleware.ts` — Protected-route Edge guard + guest redirect
  - Updated `apps/web/src/app/layout.tsx` & `page.tsx`
- Tests, contracts, visuals & validators:
  - `tests/unit/auth-security.test.ts`, `contracts/auth.contract.json`, `docs/assets/step_4_1_auth_architecture.png`, `docs/step-4.1-authentication.md`, `scripts/validate_auth.py`

## 4. API Contracts (Element 6)

| Method & Path           | Rate Limit |     Auth      | Request Body                        | Response                                                       |
| :---------------------- | :--------: | :-----------: | :---------------------------------- | :------------------------------------------------------------- |
| `POST /api/auth/signup` |   20/min   |    Public     | `{ name, email, phone?, password }` | `201` `{ user, profileComplete: false, token }` + `Set-Cookie` |
| `POST /api/auth/login`  |   20/min   |    Public     | `{ email, password }`               | `200` `{ user, profileComplete, token }` + `Set-Cookie`        |
| `POST /api/auth/logout` |  200/min   |    Public     | `{}`                                | `200` `{ success: true }` + Clear-Cookie                       |
| `GET /api/auth/me`      |  200/min   | `requireAuth` | —                                   | `200` `{ user, profileComplete, authMechanism, tokenType }`    |

_(Versioned `/api/v1/auth/*` aliases are mounted alongside `/api/auth/*`.)_

## 5. Security & Edge Cases Handled (Element 8)

- Duplicate email registration returns `409 CONFLICT` (guarded by pre-check + PostgreSQL `P2002` catch).
- Weak passwords (missing digits or `< 8` chars) rejected at both frontend Zod check and backend Fastify route.
- Open-redirect attacks (`?next=//evil.com`, `?next=https://...`) neutralized by `sanitizeRedirectPath()`.
- Evaluation bearer tokens rejected in cookies; eval accounts rejected on `/api/auth/login`.
- Pino structured logger redacts `authorization`, `cookie`, `password`, `token`, and `passwordHash` automatically.

## 6. Testing Commands & Acceptance Criteria (Element 9)

```powershell
# 1. Automated Step 4.1 contract & code verification
python scripts/validate_auth.py
python scripts/validate_monorepo.py

# 2. Typecheck, lint & run Vitest auth-security unit suite
pnpm ci:check

# 3. Smoke-test live API + Web locally
pnpm dev
# Visit http://localhost:3000/register and http://localhost:3000/login
```

## 7. Next-Step Dependencies (Element 10)

- **Next Step (Step 4.2 — User Onboarding Wizard):** Implement `GET /api/profile` & `PATCH /api/profile` (with allergen alias normalization, city-centroid coordinate fallback, and active confirmation invalidation) plus the 6-step interactive `/onboarding` wizard (Personal Info → Location → Diet → Allergens → Budget → Launch Genie).
