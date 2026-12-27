# Twiggy Genie — Step 6.4: Three-Concept Budget Protection

## Overview

Implements and enforces three distinct budget concepts deterministically in backend code across `@twiggy/policy-engine`, `@twiggy/commerce`, Remote MCP (`preview_order` / `place_order`), Fastify REST APIs, PostgreSQL `CHECK` constraints, and Twiggy safety UI components.

## The Three Separate Budget Concepts

1. **User's Saved Default Budget (`defaultBudget`):** Soft personal spending comfort limit persisted in `user_profiles.default_budget` (`₹100 – ₹50,000`). Surfaces `DEFAULT_BUDGET_WARNING` (or blocks under `strictDefaultBudget: true`).
2. **Current Request Budget (`requestedBudget`):** Explicit spending cap from the user's current turn (e.g., _"under ₹300"_). **Never silently exceeded:** blocks `previewOrder()` and `placeOrder()` with `422 POLICY_BUDGET_EXCEEDED` unless explicitly acknowledged via `budgetOverrideConfirmed: true`.
3. **Hard Confirmation Threshold (`₹2,000`):** Independent of both default and requested budgets. Strictly `totalInr > 2000` (`₹2,000` exact does not trigger; `₹2,001+` does) sets `requiresHighValueConfirm: true` and blocks `placeOrder()` with `422 HIGH_VALUE_CONFIRMATION_REQUIRED` until explicit renewed confirmation (`highValueConfirmed: true`) is received and timestamped in `order_confirmations.high_value_confirmed_at`.

## All-Inclusive Pricing Headroom (Anti-Silent-Creep)

`computeMaxSubtotalForBudget()` guarantees delivery fee (`₹30` under `₹499`, free at `₹499+`) and GST (`5%`) are factored into budget ceilings:

- `₹300` budget → max dish subtotal `₹257` (`622` of `1798` dishes priced `≤ ₹300` would silently exceed `₹300` after fee + tax!)
- `₹350` budget → max dish subtotal `₹305`
- `₹500` budget → max dish subtotal `₹448` (qualifies for free delivery at `₹499+` or fee under `₹499`)
- `₹2,000` threshold → max dish subtotal `₹1905` before triggering renewed confirmation

## Architecture & Catalog Price Distribution Diagram

![Step 6.4 Budget Protection](assets/step_6_4_budget_protection.png)
