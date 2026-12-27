# Twiggy Genie — Phase 09 · Step 9.6: Cart & Checkout UX (Phase 09 Sign-Off)

## Overview

Completes **Phase 09 (Premium Frontend & Design System)** by delivering Twiggy Genie's end-to-end **7-Stage Server-Verified Cart & Checkout Experience** (`/cart` + `/checkout`), guaranteeing that the confirmation screen displays strictly the **actual server-generated `OrderPreviewView`** (`confirmationId`, `cartVersion`, SHA-256 `cartHash`, `expiresAt`, and backend `pricing`) rather than a client-calculated approximation.

## All 7 Checkout Stages Implemented (`CheckoutFlowShell.tsx` + `CheckoutStepper.tsx`)

1. **Cart Review (`cart_review`)** — Displays live cart items, quantities, dietary/allergen badges, and `Cart v{version}` lock.
2. **Item Validation (`item_validation`)** — Runs `POST /api/cart/validate` on load, surfaces any blocking PolicyEngine issues (diet, allergen, closed restaurant, unavailable dish), and provides 1-click **Prune incompatible** (`POST /api/cart/prune-incompatible`).
3. **Delivery Details (`delivery_details`)** — `DeliveryAddressSelector.tsx` loads saved addresses (`GET /api/addresses`), highlights the default address, flags city differences against the restaurant's city, and automatically clears stale previews on address switch.
4. **Price Summary (`price_summary`)** — Renders server-calculated `PriceSummary` (`subtotal`, `deliveryFee`, `GST`, `total`) paired with `BudgetGuardrailMeter` against the user's saved default budget.
5. **Confirmation Preview (`confirmation_preview`)** — Calls `POST /api/orders/preview`, verifies preview authenticity via `verifyServerOrderPreview()` (`confirmationId`, SHA-256 `cartHash`, `cartVersion === cart.version`, unexpired `expiresAt`), and mounts live `ConfirmationTokenTimerCard` with **Revoke** & **Refresh** controls.
6. **User Approval (`user_approval`)** — Displays server-verified `CheckoutPreview` and enforces dedicated `HighValueConfirmationModal` (un-prechecked renewed attestation) whenever `total > ₹2,000`.
7. **Order Success (`order_success`)** — Renders `OrderSuccessCard.tsx` with immutable price snapshots, `OrderStatus` progress bar, and direct links to `/orders/[id]` and `/genie`.

## Phase 09 Frontend Type-Alignment Audit

Aligned all client API calls across `/cart`, `/checkout`, `/orders`, `/orders/[id]`, `GenieWorkspace`, and `GenieRightPanel` cleanly with `apps/web/src/lib/api.ts` (`cartApi.updateItem(id, { quantity })`, `ordersApi.list({ page, limit })`, `ordersApi.cancel(id, { reason })`, `ConfirmationTokenTimerCard onRefreshPreview`).

## 7-Stage Checkout Architecture & Phase 09 Sign-Off Diagram

![Step 9.6 Cart and Checkout UX](assets/step_9_6_cart_checkout_ux.png)
