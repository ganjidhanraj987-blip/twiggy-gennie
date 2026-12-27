# Twiggy Genie — Step 5.5: Order Service

## Overview

Implements the immutable Order Service (`packages/commerce/src/orderService.ts`), finite state machine (`packages/commerce/src/orderStateMachine.ts`), Fastify routes (`apps/api/src/routes/orders.ts`), live MCP tool wiring (`preview_order`, `place_order`, `track_order`, `cancel_order`), and Checkout/Tracking UI components (`CheckoutPreview`, `OrderStatusBadge`, `OrderTimeline`, `OrderHistoryList`).

## Key Capabilities

- **Confirmation-gated checkout**: `previewOrder` issues a 300s expiring `OrderConfirmation` bound to `(userId, cartVersion, cartHash, total)`.
- **Atomic single-use placement**: `placeOrder` runs inside `withSerializableTransaction`, enforces `Order.confirmationId @unique`, snapshots `OrderItem` prices & allergens immutably, records initial `PLACED` event, and clears the cart.
- **Strict FSM & cancellation window**: `PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED`; customer cancellation permitted strictly in `PLACED` or `ACCEPTED`.

## Architecture Diagram

![Step 5.5 Order Service](assets/step_5_5_order_service.png)
