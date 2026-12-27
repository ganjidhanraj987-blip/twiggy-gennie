# Step 5.2 — Menu Service, Category Grouping & Dish Detail (`@twiggy/commerce` + REST + MCP)

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 05 (Commerce Backend Engineering) → Step 5.2  
**Machine-Readable Contract:** `contracts/menu.contract.json`  
**Visual Architecture & Category Distribution:** `docs/assets/step_5_2_menu_service.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Build the shared menu retrieval and dish-detail service in `@twiggy/commerce` serving **both** Fastify REST endpoints (`GET /api/restaurants/:id/menu`, `GET /api/dishes/:id`) and the remote MCP tool `get_menu`, covering all **9 required Step 5.2 features**:

1. Restaurant menu retrieval (`getRestaurantMenu`)
2. Category-based organization (deterministic classification covering 3,000/3,000 dataset dishes across 9 active categories)
3. Single-dish detail (`getDishById`) with sibling portion variants
4. Dietary information (`vegType`, `jainFriendly`, `dietaryBadges` — never conflating Veg with Jain)
5. Allergen information (normalized canonical allergens + honest `"No listed allergens in dataset"` notice)
6. Spice level (`0..5` + human-readable `spiceLabel`)
7. Price (`INR` integer)
8. Preparation time (`prepMinutes`) + deterministic dish-level ETA (`prepMinutes + travelMinutes`)
9. Availability (`available`) + per-user PolicyEngine eligibility (`isEligibleForUser`, `policyBlockCode`, `policyBlockReason`)

## 2. Dataset-Grounded Menu Categories (Element 2)

| Menu Category            | Total Dishes | Jain-Friendly Veg | Regular Veg | Egg / Non-Veg |
| :----------------------- | :----------: | :---------------: | :---------: | :-----------: |
| `Combos & Meals`         |     678      |        153        |     326     |      199      |
| `Biryani & Rice`         |     535      |        156        |     158     |      221      |
| `Curries & Mains`        |     461      |        38         |     82      |      341      |
| `Dosas, Idli & Tiffins`  |     266      |        153        |     113     |       0       |
| `Desserts & Sweets`      |     260      |        155        |     55      |      50       |
| `Chaat & Street Bites`   |     250      |         0         |     250     |       0       |
| `Salads & Healthy Bowls` |     234      |        113        |     59      |      62       |
| `Noodles & Wok Starters` |     199      |         0         |     153     |      46       |
| `Breads & Parathas`      |     117      |         0         |     68      |      49       |

_(Zero uncategorized dishes across all 120 restaurants and 3,000 dishes.)_

## 3. File & Folder Structure Added/Updated in Step 5.2 (Element 3)

- `packages/contracts/src/constants.ts` — Added `MENU_CATEGORIES`, `SPICE_LEVEL_LABELS`
- `packages/contracts/src/schemas.ts` — Expanded `GetMenuInputSchema`, added `MenuQuerySchema`, `MenuDishItemSchema`, `MenuCategoryGroupSchema`
- `packages/commerce/src/menuService.ts` & `src/index.ts` — `buildRestaurantMenu()`, `getRestaurantMenu()`, `getDishById()`, `classifyDishCategory()`, `parseDishNameAndVariant()`
- `apps/api/src/routes/restaurants.ts` — Added `GET /api/restaurants/:id/menu` (+ `/api/v1/restaurants/:id/menu`)
- `apps/api/src/routes/dishes.ts` & `apps/api/src/app.ts` — Added `GET /api/dishes/:id` (+ `/api/v1/dishes/:id`)
- `apps/mcp-server/src/registerMcpRoute.ts` — Wired MCP Tool 02 (`get_menu`) live to `getRestaurantMenu()`
- `apps/web/src/lib/api.ts` — Added `restaurantsApi.getMenu()` and `dishesApi.getById()`
- `tests/unit/menu-service.test.ts`, `contracts/menu.contract.json`, `docs/assets/step_5_2_menu_service.png`, `docs/step-5.2-menu-service.md`, `scripts/validate_menu.py`

## 4. API Contracts (Element 6)

| Method & Path                   |      Auth      | Query / Input                                                                                                                        | Response (`200`)                                                            |
| :------------------------------ | :------------: | :----------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| `GET /api/restaurants/:id/menu` | `optionalAuth` | `category, q, query, diet, vegOnly, excludeAllergens, maxPrice, minSpiceLevel, maxSpiceLevel, availableOnly, eligibleOnly, lat, lng` | `{ restaurant, summary, categories[], dishes[], appliedFilters, etaModel }` |
| `GET /api/dishes/:id`           | `optionalAuth` | `lat?, lng?`                                                                                                                         | `{ dish, restaurant, eta, siblingVariants[] }`                              |
| MCP `get_menu`                  |  `Bearer JWT`  | `GetMenuInputSchema` (`restaurantId` + optional filters)                                                                             | Exact same `RestaurantMenuResult` JSON                                      |

## 5. Security & Data-Honesty Invariants (Element 8)

- **No Unverified Allergen-Free Claims:** Dishes with `allergens: []` explicitly emit `hasListedAllergens: false` and `allergenNotice: "No listed allergens in dataset"`.
- **Policy Transparency:** Authenticated requests (or explicit `diet`/`excludeAllergens` filters) annotate every dish with `isEligibleForUser`, `policyBlockCode` (`RESTAURANT_CLOSED`, `DISH_UNAVAILABLE`, `DIET_VIOLATION`, `ALLERGEN_CONFLICT`), and human-readable `policyBlockReason`.
- **Duplicate Dish-Name Safety:** Dishes are ordered deterministically by primary dataset ID (`D0001..D3000`), tagged with `duplicateNameInRestaurant`, and linked via `siblingVariants` on dish detail.
- **Prompt-Injection Isolation:** Parent restaurant descriptions pass through `sanitizeUntrustedDescription()`.

## 6. Testing Commands & Acceptance Criteria (Element 9)

```powershell
# 1. Automated Step 5.2 + monorepo integrity validators
python scripts/validate_menu.py
python scripts/validate_monorepo.py

# 2. Typecheck, lint & run Vitest unit suite (including menu-service.test.ts)
pnpm ci:check

# 3. Live API smoke tests (PowerShell)
Invoke-RestMethod "http://localhost:4000/api/restaurants/R001/menu?diet=jain&excludeAllergens=peanut&eligibleOnly=true"
Invoke-RestMethod "http://localhost:4000/api/dishes/D0001"
```

## 7. Next-Step Dependencies (Element 10)

- **Next Step (Step 5.3 — Delivery Estimation):** Consolidate the configurable Haversine delivery estimation service (`packages/commerce/src/deliveryService.ts` + `GET /api/delivery/estimate` endpoint) with deterministic coordinate/city lookup, configurable average speed & handling allowance, multi-item cart prep-time aggregation (`max(prepMinutes) + travelMinutes`), and consistency tests proving identical ETA across discovery, menu, cart preview, and order placement.
