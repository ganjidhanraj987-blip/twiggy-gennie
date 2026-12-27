# Twiggy Genie — Phase 07 · Step 7.3: Formal MCP Tool Contracts

## Overview

Defines formal, machine-readable, single-source-of-truth contracts (`packages/contracts/src/mcpToolContracts.ts` + `contracts/mcp-tool-contracts.json`) for all **8 Twiggy MCP tools**, exposed live at `GET /mcp/contracts` and `GET /mcp/contracts/:toolName` and rendered interactively in the Developer Centre (`McpToolContractExplorer.tsx`).

## 9-Dimension Contract Matrix Across All 8 Tools

|  #   | Tool Name            | Required Params  | Optional Params |       Auth Scope        | Error Codes | PolicyEngine / Backend Validators                                                                                                                                                           |
| :--: | :------------------- | :--------------- | :-------------: | :---------------------: | :---------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `01` | `search_restaurants` | _(none)_         |       17        |  `AUTHENTICATED_USER`   |      2      | `resolveEffectiveDiet`, `validateDietaryCompatibility`, `resolveEffectiveAllergens`, `validateAllergens`, `sanitizeUntrustedDescription`, `sanitizeUntrustedDishName` + `_security` framing |
| `02` | `get_menu`           | `restaurantId`   |       10        |  `AUTHENTICATED_USER`   |      3      | `validateRestaurantAvailability`, `validateDishAvailability`, diet/allergen checks, honest empty-allergen notice + `_security` framing                                                      |
| `03` | `add_to_cart`        | `dishId`         |        3        |  `AUTHENTICATED_USER`   |      9      | `assertDishAllowedForUser` (open, available, diet, allergens), single-restaurant lock, `quantity=0` removal (`removeCartItemByDishId`), confirmation invalidation                           |
| `04` | `view_cart`          | _(none)_         |        3        | `RESOURCE_OWNER_STRICT` |      2      | `validateOrderConstraints`, owner isolation, server totals + `>₹2,000` flag                                                                                                                 |
| `05` | `preview_order`      | _(none)_         |        6        | `RESOURCE_OWNER_STRICT` |      9      | Full `validateOrderConstraints` (diet, allergens, strict `requestedBudget`, open/available), invalidates stale tokens, mints 300s `confirmationId`                                          |
| `06` | `place_order`        | `confirmationId` |        4        | `RESOURCE_OWNER_STRICT` |     13      | Zero-TOCTOU `assertOrderAllowedForUser`, `verifyConfirmationRecord`, timing-safe `verifyCartHashMatch`, hard `₹2,000` renewed confirmation, atomic `@unique` consumption                    |
| `07` | `track_order`        | `orderId`        |        1        | `RESOURCE_OWNER_STRICT` |      4      | Owner-only (`403`), `syncOrderLifecycleInDb`, `computeMissingLifecycleEvents`, `assertValidOrderTransition`                                                                                 |
| `08` | `cancel_order`       | `orderId`        |        1        | `RESOURCE_OWNER_STRICT` |      5      | Owner-only (`403`), live lifecycle sync, `isOrderCancellable` (`PLACED`/`ACCEPTED` only; `409` once `PREPARING+`)                                                                           |

## Universal Authorization Contract (All 8 Tools)

- **Scheme:** `Authorization: Bearer <token>` (HS256 JWT; `tokenType ∈ {"eval", "bearer"}`).
- **Browser Cookies:** Explicitly rejected (`401 UNAUTHORIZED` + RFC 6750 `WWW-Authenticate` header).
- **Structured Output Envelope:** Every tool returns both universal JSON text `content[0].text` and MCP `2025-03-26` `structuredContent` (`{ ok, tool, data | error, _security?, meta }`).

## Contract Coverage Architecture Diagram

![Step 7.3 MCP Tool Contracts](assets/step_7_3_mcp_tool_contracts.png)
