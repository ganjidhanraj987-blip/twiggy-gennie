# Twiggy Genie — Phase 08 · Step 8.4: Multi-Turn Intelligence

## Overview

Equips Twiggy Genie with stateful **Multi-Turn Working Memory & Reference Resolution** (`packages/agent/src/orchestrator/multiTurnContext.ts`), ensuring every follow-up turn understands prior dishes, active cart items, active/excluded restaurants, carried safety & preference constraints, pending confirmations, and active order IDs — rather than processing each message in isolation.

## All 7 Mandatory Multi-Turn Follow-Up Patterns Verified

|  #   | User Says                   | Follow-Up Type            | Stateful Backend Action                                                                                                                |
| :--: | :-------------------------- | :------------------------ | :------------------------------------------------------------------------------------------------------------------------------------- |
| `01` | _"Make it two"_             | `UPDATE_QUANTITY`         | Resolves focused/latest cart dish and calls `add_to_cart(mode="set", quantity=2)`                                                      |
| `02` | _"Remove the starter"_      | `REMOVE_CATEGORY_OR_DISH` | Classifies cart items via `classifyDishCategory()`, identifies the starter dish, and calls `removeCartItemByDishId()`                  |
| `03` | _"Replace paneer"_          | `REPLACE_DISH`            | Adds `"paneer"` to `excludedDishKeywords`, preserves diet/allergen/budget constraints, and searches non-paneer replacements            |
| `04` | _"Something less spicy"_    | `ADJUST_SPICE`            | Lowers `maxSpiceLevel` (`<= 2`, `"mild"`) while carrying forward prior dish/cuisine/budget/allergen constraints                        |
| `05` | _"Find another restaurant"_ | `CHANGE_RESTAURANT`       | Appends `activeRestaurantId` to `excludedRestaurantIds` and discovers alternative open restaurants in the same city                    |
| `06` | _"Keep it under ₹300"_      | `REVALIDATE_BUDGET`       | Revalidates live cart total via `validateCartForCheckout(requestedBudget=300)` and surfaces budget-fitting alternatives if over        |
| `07` | _"Track my order"_          | `TRACK_ACTIVE_ORDER`      | Resolves `activeOrderId` from conversation state / `conversations.active_order_id` and invokes `track_order` with lifecycle projection |

## Persistent Multi-Turn Conversations

- `POST /api/genie/conversations`, `GET /api/genie/conversations`, `GET /api/genie/conversations/:id` (strict owner-only `403` isolation).
- `POST /api/genie/orchestrate` hydrates live cart items, persisted message history, and `activeOrderId` from PostgreSQL and returns updated `conversationState` + `multiTurnResolution` on every turn.

## Architecture & Multi-Turn State Diagram

![Step 8.4 Multi-Turn Intelligence](assets/step_8_4_multi_turn_intelligence.png)
