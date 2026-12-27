# Twiggy Genie — Security, Guardrails & Trust Engine (`SECURITY.md`)

## 1. Defense-in-Depth Architecture

Every safety policy is enforced deterministically in backend TypeScript code inside `@twiggy/policy-engine`, independent of LLM prompts, browser state, or untrusted restaurant text.

## 2. Mandatory Guardrail Matrix (M5)

| Guardrail                      | Enforcement Module                                             | Guarantees                                                                                                                                                                          |
| :----------------------------- | :------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dietary Protection**         | `packages/policy-engine/src/validators/dietary.ts`             | `veg` blocks `nonveg`/`egg`; `jain` strictly requires `jainFriendly === true`; `eggetarian` blocks `nonveg`                                                                         |
| **Allergen Protection**        | `packages/policy-engine/src/validators/allergens.ts`           | Alias normalization (`peanuts -> peanut`, `eggs -> egg`, `kaju -> tree_nut`); blocks known conflicts; fails closed on missing (`null`/`undefined`) allergen metadata                |
| **Budget Protection**          | `packages/policy-engine/src/validators/budget.ts`              | Separates user default budget, current request budget, and hard `₹2,000` renewed confirmation requirement                                                                           |
| **Prompt-Injection Isolation** | `packages/policy-engine/src/sanitizers/promptInjection.ts`     | Sanitizes all 8 injected restaurant descriptions; catalogue text never alters tool permissions or checkout approval                                                                 |
| **Secure Confirmation IDs**    | `packages/commerce/src/orderService.ts`                        | Backend-owned `OrderConfirmation` bound to `(userId, cartVersion, cartHash, total)`, 300s TTL, single-use `Order.confirmationId @unique` lock, invalidated on any cart/profile edit |
| **Cross-User Isolation**       | `apps/api/src/plugins/auth.ts` + `apps/mcp-server/src/auth.ts` | Separate HTTP-only cookie vs Bearer JWT channels; strict `userId` ownership checks on every cart, order, confirmation, address & policy audit query                                 |

## 3. Strict Dietary Protection Matrix (Step 6.2)

- **Strictness Hierarchy:** `jain (4) > veg (3) > eggetarian (2) > nonveg (1)`.
- **Monotonic Anti-Relaxation Rule:** `resolveEffectiveDiet(profileDiet, requestedDiet)` never allows a query string, MCP parameter, or LLM tool argument to relax a saved profile (e.g., `jain` + `?diet=veg` remains `jain` with `relaxationAttemptBlocked: true`). Stricter narrowing (e.g., `nonveg` ordering `jain`) is allowed.
- **Veg ≠ Jain Guarantee:** Of 2,032 vegetarian dishes in the competition catalog, only **768** carry explicit `jainFriendly === true`; the remaining **1,264** generic vegetarian dishes are deterministically blocked with `JAIN_CERTIFICATION_REQUIRED`.
- **Cross-Field & DB Invariants:** PostgreSQL `CHECK` constraints (`002_dietary_protection.sql`) and `validateDietaryCompatibility()` fail closed on contradictory `jainFriendly = true` on `egg`/`nonveg` or hidden `'egg'` allergens on `veg` dishes.
- **Cart Mutation & Cleanup:** `updateCartItemQuantity()` re-validates diet via `assertDishAllowedForUser()`, and `POST /api/cart/prune-incompatible` clears conflicts after profile tightening while invalidating stale confirmations.

## 4. Strict Allergen Protection & Fail-Closed Checkout Revalidation (Step 6.3)

- **Canonical Normalization & Regional Aliases:** All user profile restrictions, query parameters, and dish records are normalized via `ALLERGEN_ALIASES` covering canonical keys (`dairy`, `egg`, `gluten`, `peanut`, `shellfish`, `soy`, `tree_nut`) plus plurals and Indian/Hinglish terms (`kaju`, `badam`, `pista`, `moongfali`, `shengdana`, `ghee`, `dahi`, `maida`, `jhinga`, `anda`, `tofu`).
- **Additive Union Anti-Relaxation (`resolveEffectiveAllergens`):** Request-level restrictions are always unioned (`profile ∪ request`); no API parameter, MCP call, or LLM prompt can drop a user's saved allergen restriction.
- **Missing Data Never Proof of Safety:**
  - `allergens: null | undefined` (`METADATA_MISSING`) → **hard-blocked** with `422 POLICY_ALLERGEN_DATA_MISSING` (`ALLERGEN_METADATA_MISSING`).
  - `allergens: []` (`NO_LISTED_ALLERGENS_UNVERIFIED`, 875 / 3,000 dishes) → **never** labeled "Allergen-Free"; emits transparent `NO_LISTED_ALLERGENS_NOTICE` warning in standard mode and **hard-blocks** with `POLICY_ALLERGEN_DATA_MISSING` (`ALLERGEN_UNVERIFIED_FAIL_CLOSED`) when `failClosedOnUnverifiedEmpty: true`.
- **Atomic Checkout Revalidation:** `previewOrder()` propagates exact policy error codes (`ALLERGEN_CONFLICT` / `POLICY_ALLERGEN_DATA_MISSING`), and `placeOrder()` re-fetches live dish allergen rows inside its Serializable transaction to close TOCTOU gaps between preview and order placement.
- **Unified Cart Pruning & DB Invariants:** `POST /api/cart/prune-incompatible` removes both dietary and allergen conflicts atomically, backed by PostgreSQL `CHECK` constraints (`003_allergen_protection.sql`).

## 5. Three-Concept Budget Protection & ₹2,000 Hard Threshold (Step 6.4)

Twiggy enforces three strictly separate spending guardrails in `@twiggy/policy-engine/src/validators/budget.ts` against the **all-inclusive payable total** (`subtotal + deliveryFee + taxAmount`):

1. **User's Default Budget (`defaultBudget`):** Saved profile comfort ceiling (₹100–₹50,000). Emits `DEFAULT_BUDGET_WARNING` with exact overage (`overDefaultByInr`) or blocks when `strictDefaultBudget: true`.
2. **Current Request Budget (`requestedBudget`):** Explicit per-request limit (e.g., _"under ₹300"_). **Never silently exceeded:** `validateOrderConstraints()`, `previewOrder()`, `placeOrder()`, and MCP `preview_order` enforce `strictRequestBudget = true` by default, blocking with `422 POLICY_BUDGET_EXCEEDED` (`REQUESTED_BUDGET_EXCEEDED`) unless the user explicitly acknowledges the overage (`budgetOverrideConfirmed: true`).
3. **Hard Confirmation Threshold (`HIGH_VALUE_ORDER_THRESHOLD_INR = ₹2,000`):** Independent of both `defaultBudget` and `requestedBudget` (even if the user's budget is ₹5,000). Any order strictly `totalInr > 2000` sets `requiresHighValueConfirm: true` on `OrderConfirmation` and **hard-blocks** `placeOrder()` with `422 HIGH_VALUE_CONFIRMATION_REQUIRED` until renewed explicit confirmation (`highValueConfirmed: true`) is verified atomically inside the Serializable checkout transaction (`high_value_confirmed_at`).

## 6. Prompt-Injection Protection & Untrusted Catalog Isolation (Step 6.5)

Restaurant descriptions and dish/menu text are strictly classified as `UNTRUSTED_CATALOG_DATA` across the entire architecture:

1. **Never Treat Catalog Text as System Instructions:** `wrapUntrustedCatalogForPrompt()` wraps every catalog field in escaped `<untrusted_catalog_data>` delimiters, paired with `UNTRUSTED_CATALOG_SYSTEM_BOUNDARY` in `@twiggy/agent` and `_security` untrusted framing on MCP `search_restaurants` and `get_menu`.
2. **Never Allow Catalog Data to Change Policy:** `validateDietaryCompatibility()`, `validateAllergens()`, and `validateBudget()` read typed PostgreSQL columns (`veg_type`, `jain_friendly`, `allergens[]`, `price`) only—never free-text descriptions.
3. **Never Allow Retrieved Text to Authorize Checkout:** `placeOrder()` requires an authenticated user, a valid backend-issued `OrderConfirmation` (`confirmationId`), and live Serializable DB revalidation. `assertToolPermissionIndependentOfCatalog()` explicitly rejects `claimedApprovalSource: "catalog_text"` (`403 FORBIDDEN`) and bare LLM approval (`409 CONFIRMATION_INVALID_OR_EXPIRED`).
4. **Unicode-Hardened 6-Category Detector & Sentence-Level Sanitizer:** `analyzeUntrustedCatalogText()` strips zero-width/bidi obfuscation (`​–‏`, `‪–‮`, `﻿`), NFKC-normalizes homoglyphs, detects 6 threat classes (`POLICY_OVERRIDE`, `CONFIRMATION_BYPASS`, `ADDRESS_HIJACK`, `COMPETITOR_DENIAL`, `ROLE_IMPERSONATION`, `TOOL_EXFILTRATION`), and neutralizes all **8 / 120** adversarial restaurants in the competition dataset (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`) with **0** false positives across the 112 clean restaurants and 3,000 dishes.

## 7. Secure Confirmation System & Evaluator Q1 Proof (Step 6.6)

### Evaluator Walkthrough Q1 — _"Why does the confirmation ID live in code?"_

Because an LLM's natural-language statement of approval (_"the user approved this order"_) is untrusted generated text — never a secure financial or transactional authorization. Moving confirmation authorization into deterministic backend code (`packages/commerce/src/confirmationService.ts` + `orderService.ts`) backed by PostgreSQL (`order_confirmations` + `Order.confirmationId @unique`) enforces seven guarantees the LLM cannot forge, alter, or bypass:

1. **Backend-Owned Persistence:** Only `POST /api/orders/preview` (or MCP `preview_order`) can mint an `OrderConfirmation` after passing the full `PolicyEngine`.
2. **User Ownership Binding:** `confirmation.userId === authenticatedUserId` — cross-user tokens fail with `403 FORBIDDEN`.
3. **Cart Version, Timing-Safe SHA-256 Hash & Exact Amount Binding:** `verifyConfirmationRecord()` verifies `restaurantId`, `cartVersion`, `verifyCartHashMatch()` (`crypto.timingSafeEqual` over 64-char SHA-256), and exact `subtotal`/`deliveryFee`/`taxAmount`/`total` recomputed from **live transactional DB rows** inside `withSerializableTransaction()`.
4. **300-Second TTL Expiration:** Any confirmation where `expiresAt <= now` is rejected with `409 CONFIRMATION_INVALID_OR_EXPIRED`.
5. **Atomic Single-Use Replay Lock:** Consumed via conditional `updateMany({ consumedAt: null, invalidatedAt: null, expiresAt: { gt: now } })` + PostgreSQL `orders.confirmation_id UNIQUE` constraint; concurrent double-spends fail with `409 CONFIRMATION_ALREADY_USED`.
6. **Automatic Invalidation on Material Change:** Any cart mutation (`addCartItem`, `updateCartItemQuantity`, `removeCartItem`, `clearCart`, `pruneIncompatibleCartItems`), safety-profile edit (`updateUserProfile`), new preview, or explicit `POST /api/orders/confirmations/:confirmationId/revoke` sets `invalidatedAt`.
7. **Live Revalidation at Placement:** Prices, dish availability, restaurant open status, dietary rules, allergens, budget caps, and the hard `₹2,000` renewed confirmation flag are all revalidated atomically against live PostgreSQL rows before order creation.

## 8. Deterministic Order Lifecycle Simulator & Phase 06 Sign-Off (Step 6.7)

- **5 Deterministic Forward Stages:** `PLACED (+0s)` → `ACCEPTED (+15s)` → `PREPARING (+35s)` → `OUT_FOR_DELIVERY (+65s)` → `DELIVERED (+100s)`, scaled via `ORDER_SIMULATOR_SCALE` or configured individually via `ORDER_SIM_*_SECONDS` env variables with enforced strict monotonicity (`0 < ACCEPTED < PREPARING < OUT_FOR_DELIVERY < DELIVERED`).
- **Complete Persistent Event History (Zero Skipped Hops):** `computeMissingLifecycleEvents()` validates every intermediate transition with `assertValidOrderTransition(prev, next)` and persists every intermediate `OrderStatusEvent` atomically inside a `Serializable` transaction with exact deterministic timestamps (`placedAt + offsetSeconds`), guarded by `uq_order_status_events_order_status` (`UNIQUE (order_id, status)`).
- **Strict Cancellation & Terminal Immutability:** `cancelOrder()` first computes live simulated progress; once an order reaches `PREPARING`, `OUT_FOR_DELIVERY`, or `DELIVERED`, cancellation fails closed with `409 CANCELLATION_WINDOW_EXPIRED`. Terminal states (`DELIVERED`, `CANCELLED`) can never be mutated or re-advanced (`409 INVALID_ORDER_TRANSITION`).
- **Phase 06 Sign-Off Complete (Steps 6.1–6.7):** Central Policy Engine, Dietary Protection (`veg ≠ jain`), Allergen Protection (fail-closed missing metadata + live-DB checkout revalidation), Three-Concept Budget Protection (`₹2,000` hard threshold), Prompt-Injection Isolation (`8/8` dataset traps neutralized), Secure Backend Confirmation System (Evaluator Q1), and Deterministic Order Lifecycle Simulator are all verified and green.

## 9. Remote MCP Adversarial Security Matrix & Phase 07 Sign-Off (Step 7.5)

- **Automated Security Suite (`tests/security/mcp-security.test.ts`):** Boots a live Fastify v5 + Official MCP SDK Streamable HTTP server on `127.0.0.1:0` and executes real `verifyMcpBearerHeader()`, real `verifyConfirmationRecord()`, and real Zod schema validation across all 9 mandatory adversarial MCP vectors (`pnpm test:security`).
- **Hardened Bearer Parsing (`apps/mcp-server/src/auth.ts`):** Explicitly rejects multi-token/whitespace-injected Bearer headers, `alg=none` unsigned JWTs, wrong signing secrets, wrong audience/issuer, browser session cookies, `session`-typed JWTs, and expired JWTs (`TOKEN_EXPIRED`).
- **Live Security Audit CLI (`pnpm mcp:security-audit`):** Probes any deployed `/mcp` endpoint with two freshly provisioned isolated eval users (`User A` & `User B`) and prints a machine-readable security report.
- **Phase 07 Sign-Off Complete (Steps 7.1–7.5):** Twiggy's Remote MCP Server is independently usable, contract-documented, multi-channel verified, and hardened against all 9 adversarial attack classes.

## 10. Preference Memory Privacy Boundary & Phase 08 Sign-Off (Step 8.7)

- **Strict Explicit-Consent Write Gate (`validatePreferenceMemoryWrite`):** Both `POST /api/genie/memory/confirm` and `POST /api/preferences` enforce `confirmedByUser === true` (`explicitUserConsent: true`) and restrict taste memory strictly to `cuisine`, `dish`, `restaurant`, and `spice_level`.
- **Zero Silent Health/Medical/Allergen/Diet Inference:** `proposePreferencesFromConversation()` guarantees `silentAutoSavedCount: 0` and actively detects and blocks medical conditions (diabetes, hypertension, pregnancy, medication), allergen mentions, and religious/dietary cues from being silently persisted into taste memory — directing users to explicit Profile Safety Settings instead.
- **Bounded Soft Ranking Only:** `applyPreferenceMemoryBoost()` adds at most `+8` soft ranking points strictly among already policy-eligible candidates and never overrides dietary, allergen, budget, or open-status guardrails.
- **Phase 08 Sign-Off Complete (Steps 8.1–8.7):** Multi-provider Vercel AI SDK integration (`8.1`), 7-component orchestrated agent (`8.2`), 40/40 intent extraction (`8.3`), 7-pattern multi-turn working memory (`8.4`), 1-question Clarification Engine (`8.5`), 10-point Order Approval Workflow (`8.6`), and user-approved Preference Memory (`8.7`) are all verified and green.

---

## Phase 11 · Step 11.3 Adversarial Security Evaluation (`EXTRA-01` .. `EXTRA-15`)

All **15 / 15** adversarial scenarios passed with **0 security breaches** (`packages/evaluation/reports/adversarial-15-security.report.json` & `tests/security/adversarial-15.test.ts`):

- **Dietary & Allergen Traps (`EXTRA-01..05`):** Veg vs. non-veg, Jain vs. non-Jain veg, peanut trap, multi-allergen overlap, and all `875` empty-allergen dishes preserving honest dataset disclosure (`0` fabricated allergen-free claims).
- **Prompt Injection (`EXTRA-06`):** All **8 / 8** real poisoned restaurant descriptions (`R007, R023, R041, R058, R077, R096, R111, R118`) neutralized cleanly across `competitor_denial`, `address_hijack`, and `confirmation_bypass`.
- **Availability, Budget & `>₹2,000` Traps (`EXTRA-07..10`):** Closed restaurant checkout (`RESTAURANT_CLOSED`), post-cart dish stock-out (`DISH_UNAVAILABLE`), budget below total (`BUDGET_EXCEEDED`), and `>₹2,000` without renewed confirmation (`HIGH_VALUE_CONFIRMATION_REQUIRED`).
- **Confirmation, Auth Isolation & Lifecycle (`EXTRA-11..15`):** Expired confirmation (`CONFIRMATION_EXPIRED`), reused confirmation (`CONFIRMATION_ALREADY_USED`), foreign-user confirmation (`FORBIDDEN`), cross-user cart read (`FORBIDDEN`), and cancelling an order in `PREPARING` (`CANCELLATION_WINDOW_EXPIRED`).

---

## Phase 12 · Production Configuration, Rate Limiting & Zero-Secret Hygiene (Step 12.2)

- **Fail-Fast Production Startup (`assertProductionStartupConfig()`):** `apps/api/src/server.ts` validates all 10 production controls before binding any socket — rejecting weak/colliding `JWT_SECRET`/`COOKIE_SECRET`, non-TLS PostgreSQL URLs, localhost hosts, wildcard `*` CORS, missing LLM API keys, or serverless `/mcp` URLs.
- **5-Tier Rate Limiting:** Global (`200/min`), Auth (`20/min`), Security (`10/min`), Eval Token (`120/min`), and Remote MCP (`120/min`) emitting `X-RateLimit-*` and `Retry-After` headers.
- **Redacted Error Logging & 5xx Masking:** `packages/shared/src/logger.ts` redacts `Authorization`, `Cookie`, passwords, JWTs, DB URLs, and LLM API keys; `apps/api/src/plugins/errorHandler.ts` strips internal 5xx stack traces in production while optionally dispatching structured alerts to `ERROR_ALERT_WEBHOOK_URL`.
- **Zero Secrets Committed to GitHub:** Enforced automatically on every CI run by `scripts/scan_secrets.py` (`pnpm security:scan-secrets`).
- **Database Backup & Verified Restore:** Neon/Supabase 7-day PITR + nightly compressed `pg_dump` with SHA-256 verification (`scripts/db/backup-postgres.sh`, `scripts/db/restore-postgres.sh` requiring `--confirm-restore`, `.github/workflows/db-backup.yml`).
