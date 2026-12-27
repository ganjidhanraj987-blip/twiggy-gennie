# Twiggy Genie — Step 5.4: Cart Service

## Overview

Implements the single-source-of-truth Cart Service (`packages/commerce/src/cartService.ts`), Fastify routes (`apps/api/src/routes/cart.ts`), live MCP tool wiring (`add_to_cart`, `view_cart`), and Twiggy design-system Live Cart components (`CartItem`, `PriceSummary`, `LiveCartPanel`).

## Key Capabilities

- **Lazy per-user cart creation** backed by PostgreSQL `carts.user_id @unique`.
- **Policy-gated additions** invoking `@twiggy/policy-engine` before mutating database state.
- **Single-restaurant invariant** with explicit `replaceCartOnRestaurantMismatch` override.
- **Deterministic server pricing**: subtotal, delivery fee (`₹30`, waived at `₹499+`), configurable GST (`TAX_RATE_PERCENT`, default `5%`), total, and `> ₹2,000` flag.
- **Serializable mutations**: increments `carts.version`, recomputes SHA-256 `cartHash`, and automatically invalidates unconsumed `order_confirmations`.

## Architecture Diagram

![Step 5.4 Cart Service](assets/step_5_4_cart_service.png)
