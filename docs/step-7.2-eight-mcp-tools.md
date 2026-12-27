# Twiggy Genie — Phase 07 · Step 7.2: Implement the Eight MCP Tools

## Overview

Modularizes and hardens all **8 mandatory Twiggy MCP tools** (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`) with 100% commerce parameter parity, MCP `2025-03-26` behavioral annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`), dependency-injectable executors (`apps/mcp-server/src/tools/`), and full PolicyEngine enforcement.

## Key Engineering Improvements in Step 7.2

1. **Closed `add_to_cart(quantity=0)` Multi-Turn Removal Gap:** Added `removeCartItemByDishId(userId, dishId)` inside `packages/commerce/src/cartService.ts` (Serializable TX using `@@unique([cartId, dishId])` index + automatic `OrderConfirmation` invalidation) so conversational edits like _"remove the starter"_ succeed seamlessly via MCP.
2. **Complete Filter Parity Across Discovery, Menu, Cart & Checkout:** Added `diet`, `vegOnly`, `excludeAllergens`, `maxPrice`, `maxPriceBand`, `sortBy`, `page`, `limit` to `SearchRestaurantsInputSchema`; `diet`, `vegOnly`, `excludeAllergens` to `GetMenuInputSchema`; `replaceCartOnRestaurantMismatch` to `AddToCartInputSchema`; `requestedBudget` / `requestedAllergens` live validation to `ViewCartInputSchema`; `addressId` to `PreviewOrderInputSchema` & `PlaceOrderInputSchema`; and `includeLifecycleProjection` to `TrackOrderInputSchema`.
3. **MCP 2025-03-26 Tool Annotations & Modular Executors:** Separated `types.ts`, `catalog.ts`, and `executors.ts` (`executeMcpToolByName()`), enabling deterministic end-to-end testing of all 8 tools in Vitest without requiring a live database.
4. **Developer Centre UI (`McpToolsCatalogue.tsx`):** Interactive filterable catalogue of all 8 MCP tools with access-level badges, backend guardrails, and example JSON payloads.

## Architecture & Tool Execution Flow Diagram

![Step 7.2 Eight MCP Tools](assets/step_7_2_eight_mcp_tools.png)
