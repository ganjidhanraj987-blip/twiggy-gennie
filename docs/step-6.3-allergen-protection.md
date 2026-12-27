# Twiggy Genie — Step 6.3: Strict Backend Allergen Protection

## Overview

Hardens backend allergen protection across `@twiggy/policy-engine`, `@twiggy/commerce`, PostgreSQL `CHECK` constraints, Fastify REST endpoints, and Twiggy safety UI components—targeting one of the most critical hidden-test evaluation areas.

## Core Security Guarantees

1. **Pre-Add & Quantity-Mutation Enforcement:** Every `addCartItem()` and `updateCartItemQuantity()` checks canonical allergens (including single & multi-allergen conflicts and Indian/Hinglish aliases).
2. **Missing Allergen Metadata Fails Closed:** `null`/`undefined` metadata fails closed with `422 POLICY_ALLERGEN_DATA_MISSING`. Empty `[]` rows (875 / 3,000 dishes) are classified `NO_LISTED_ALLERGENS_UNVERIFIED`, emit an explicit unverified warning, never claim "Allergen-Free", and optionally fail closed under `failClosedOnUnverifiedEmpty: true`.
3. **Additive Union Anti-Relaxation:** `resolveEffectiveAllergens(profile, requested)` guarantees `profile ∪ requested`—saved allergens can never be dropped.
4. **Live Checkout Revalidation & Explicit Errors:** `previewOrder()` preserves exact `ALLERGEN_CONFLICT` / `POLICY_ALLERGEN_DATA_MISSING` codes, and `placeOrder()` revalidates live PostgreSQL dish rows inside its Serializable transaction.
5. **Unified Cart Conflict Pruning:** `POST /api/cart/prune-incompatible` removes both dietary and allergen conflicts atomically while invalidating stale confirmations.

## Architecture & 3,000-Dish Allergen Prevalence Diagram

![Step 6.3 Allergen Protection](assets/step_6_3_allergen_protection.png)
