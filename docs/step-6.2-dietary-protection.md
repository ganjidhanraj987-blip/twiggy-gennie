# Twiggy Genie — Step 6.2: Strict Backend Dietary Protection

## Overview

Hardens backend dietary enforcement across `@twiggy/policy-engine`, `@twiggy/commerce`, PostgreSQL `CHECK` invariants, Fastify REST endpoints, and Twiggy safety UI components—guaranteeing vegetarian dishes are never confused with certified Jain-friendly dishes and saved user profiles can never be relaxed by request parameters or prompt injections.

## Key Engineering Guarantees

1. **Verified 4×4 Catalog Matrix (3,000 Dishes):** `jain` (768), `veg` (2,032), `eggetarian` (2,225), `nonveg` (3,000).
2. **Monotonic Strictness (`resolveEffectiveDiet`):** `jain (4) > veg (3) > eggetarian (2) > nonveg (1)` — blocks relaxation attempts in `discoveryService`, `menuService`, `orderConstraints`, and `/api/policy/dietary/check`.
3. **Fail-Closed Cross-Field Integrity:** Rejects missing/invalid `vegType`, contradictory `jainFriendly: true` on non-veg/egg, and hidden `'egg'` allergen on `veg` rows, reinforced by `packages/database/prisma/sql/002_dietary_protection.sql`.
4. **Post-Profile-Switch Cart Protection:** `updateCartItemQuantity()` re-runs `assertDishAllowedForUser()`, and `POST /api/cart/prune-incompatible` cleans up conflicting items atomically while invalidating stale confirmations.

## Architecture & Dataset Matrix Diagram

![Step 6.2 Dietary Protection](assets/step_6_2_dietary_protection.png)
