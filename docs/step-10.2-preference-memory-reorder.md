# Twiggy Genie — Phase 10 · Step 10.2: Preference Memory ("Your Usual Order from Meghana's?")

## Overview

Extends Step 8.7's user-approved preference memory into full conversational & 1-click **Usual Order Retrieval & Safe Reordering** (`packages/agent/src/orchestrator/usualOrderMemory.ts`), supporting natural queries such as _"Your usual order from Meghana's?"_, _"Order my usual from Spice House"_, _"Same as last time"_, and _"Mera usual order"_.

## Three Mandatory Re-Verification Gates Before Reordering

1. **Real Confirmed History Only:** Queries actual historical `orders` (`WHERE status <> 'CANCELLED'`) and saved preferences, matching possessive/fuzzy restaurant names (`"Meghana's"` → `"Meghana Foods"`).
2. **Live Availability & Price Drift Verification:** Looks up current PostgreSQL `restaurants.is_open`, `dishes.available`, and live `dishes.price` — flagging closed kitchens (`RESTAURANT_CLOSED`), delisted/out-of-stock dishes (`UNAVAILABLE`), and exact INR deltas (`PRICE_CHANGED`).
3. **Current PolicyEngine Safety Re-Application:** Re-runs `validateRestaurantAvailability`, `validateDishAvailability`, `validateDietaryCompatibility`, and `validateAllergens` against the user's **current** profile. If a user previously ordered chicken biryani or a peanut dish and later updated their profile to `veg`/`jain` or added a `peanut` allergy, those historical items are strictly marked `BLOCKED_BY_SAFETY_POLICY` and excluded from cart additions — and reordering still requires standard `preview_order` + explicit user approval before placement.

## Architecture & Verification Pipeline

![Step 10.2 Preference Memory Usual Order Reorder](assets/step_10_2_preference_memory_reorder.png)
