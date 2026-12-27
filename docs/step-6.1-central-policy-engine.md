# Twiggy Genie — Step 6.1: Central Policy Engine (`packages/policy-engine`)

## Overview

Refactors and expands `@twiggy/policy-engine` into a modular, auditable backend Trust Engine enforcing every mandatory safety rule across Discovery, Menu, Cart, Order Preview, Order Placement, Genie Agent, and Remote MCP Server.

## Exported Core Validators

1. `validateDietaryCompatibility()` — Enforces `veg`, `jain` (strictly distinct from `veg`), `eggetarian`, and `nonveg`.
2. `validateAllergens()` — Canonical allergen alias normalization (`peanuts -> peanut`, `eggs -> egg`, etc.) plus fail-closed missing-allergen protection (`POLICY_ALLERGEN_DATA_MISSING`).
3. `validateBudget()` — Evaluates default saved budget, current request budget, and the hard `₹2,000` renewed confirmation threshold.
4. `validateRestaurantAvailability()` — Enforces `isActive`, `isOpen`, and optional day/time operating schedule checks.
5. `validateDishAvailability()` — Enforces `available`, `stockCount`, restaurant binding, and price sanity.
6. `validateOrderConstraints()` — Aggregates all rules across an entire cart/order into one deterministic `PolicyDecision`.

## Architecture Diagram

![Step 6.1 Central Policy Engine](assets/step_6_1_central_policy_engine.png)
