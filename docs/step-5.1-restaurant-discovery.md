# Step 5.1 — Restaurant Discovery Service (`@twiggy/commerce` + REST + MCP)

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 05 (Commerce Backend Engineering) → Step 5.1  
**Machine-Readable Contract:** `contracts/discovery.contract.json`  
**Visual Architecture & Coverage:** `docs/assets/step_5_1_discovery_service.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Implement the shared restaurant discovery engine in `@twiggy/commerce` powering **both** `GET /api/restaurants` (+ `GET /api/restaurants/:id`) and the remote MCP tool `search_restaurants` with zero business-logic duplication across all **9 Step 5.1 capabilities**:

- Search by restaurant name, cuisine, or matching dish name (`q` / `query`)
- Search by city (defaulting automatically to the authenticated user's city)
- Filter by cuisine
- Filter by vegetarian/dietary availability (`vegOnly`, `diet`: `veg` / `jain` / `eggetarian` / `nonveg`, plus allergen exclusion)
- Filter by price (`maxPrice` / `maxBudget` on eligible dishes + `maxPriceBand` `1..4`)
- Filter by rating (`minRating`)
- Filter by delivery ETA (`maxEtaMinutes` using `prepMinutes + ceil((haversineKm / 25) * 60)`)
- Filter by opening status (`openOnly`, defaulting to `true` so the 9 closed stores are excluded)
- Pagination (`page`, `limit` clamped `1..50`) and deterministic sorting (`rating_desc`, `eta_asc`, `price_asc`, `name_asc`)

## 2. Technical Architecture (Element 2)

- **Single Source of Truth (`packages/commerce/src/discoveryService.ts`):**
  - `filterAndRankRestaurants()` executes deterministic policy filtering (`validateDishAvailability`, `validateDietaryCompatibility`, `validateAllergens`), prompt-injection sanitization (`sanitizeUntrustedDescription`), Haversine ETA calculation (`calculateDeliveryEtaMinutes`), sorting, and pagination.
  - `discoverRestaurants()` queries indexed PostgreSQL rows (`restaurants(city, is_open, cuisine, rating)`) and enriches authenticated requests with `UserProfile` defaults (`city`, `lat/lng`, `diet`, `allergens`).
  - `getRestaurantById()` returns restaurant metadata, 7-day `restaurant_hours`, live `restaurant_status`, deterministic ETA, and eligible dish count.
- **Unified REST & MCP Invocation:** Both `apps/api/src/routes/restaurants.ts` and `apps/mcp-server/src/registerMcpRoute.ts` (`search_restaurants` tool) invoke `discoverRestaurants()` directly.

## 3. File & Folder Structure Added/Updated in Step 5.1 (Element 3)

- `packages/contracts/src/schemas.ts` — Added `RestaurantDiscoveryQuerySchema`, `RestaurantSortSchema`, `MatchingDishPreviewSchema`, `RestaurantDiscoveryItemSchema`
- `packages/commerce/src/discoveryService.ts` — Full discovery & detail service (`filterAndRankRestaurants`, `discoverRestaurants`, `getRestaurantById`)
- `packages/commerce/src/index.ts` & `packages/commerce/package.json` — Exports discovery service
- `apps/api/src/routes/restaurants.ts` & `apps/api/src/app.ts` — `GET /api/restaurants` & `GET /api/restaurants/:id` (+ `/api/v1/restaurants*`) with `optionalAuth`
- `apps/mcp-server/src/registerMcpRoute.ts` — Wired `search_restaurants` MCP tool live to `discoverRestaurants()`
- `apps/web/src/lib/api.ts` — Added typed `restaurantsApi.search()` & `restaurantsApi.getById()`
- `tests/unit/restaurant-discovery.test.ts`, `contracts/discovery.contract.json`, `docs/assets/step_5_1_discovery_service.png`, `docs/step-5.1-restaurant-discovery.md`, `scripts/validate_discovery.py`

## 4. API Contracts (Element 6)

| Method & Path              |      Auth      | Query Parameters                                                                                                                                                                               | Response (`200`)                                                                            |
| :------------------------- | :------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------ |
| `GET /api/restaurants`     | `optionalAuth` | `city, q, query, cuisine, diet, vegOnly, excludeAllergens, maxPrice, maxBudget, maxPriceBand, minRating, maxEtaMinutes, minSpiceLevel, maxSpiceLevel, openOnly, lat, lng, sortBy, page, limit` | `{ restaurants, pagination, appliedFilters, etaModel }`                                     |
| `GET /api/restaurants/:id` | `optionalAuth` | `lat?, lng?`                                                                                                                                                                                   | Full restaurant detail + `status`, `hours[]`, `etaMinutes`, `eligibleDishCount`, `etaModel` |
| MCP `search_restaurants`   |  `Bearer JWT`  | `SearchRestaurantsInputSchema`                                                                                                                                                                 | Exact same `RestaurantDiscoveryResult` JSON                                                 |

## 5. Security & Edge Cases Handled (Element 8)

- **Prompt-Injection Isolation:** All 8 flagged descriptions (`R007, R023, R041, R058, R077, R096, R111, R118`) pass through `sanitizeUntrustedDescription()` before leaving discovery.
- **Veg vs. Jain & Allergens:** Certified `jainFriendly === true` is enforced for Jain profiles; normalized allergen aliases (e.g., `peanuts` → `peanut`, `soy`) filter out unsafe dishes (Intent #10 Chinese + soy returns `0` matches cleanly).
- **Exact Ground-Truth Match:** Verified against the real 120/3,000 dataset that official Intent #1 (`Bengaluru, veg, no peanuts, spicy >= 4, <= ₹300, ETA <= 30m`) returns the exact 5 dishes `D0601, D0618, D1815, D2114, D2421`.

## 6. Testing Commands & Acceptance Criteria (Element 9)

```powershell
# 1. Automated Step 5.1 + monorepo integrity validators
python scripts/validate_discovery.py
python scripts/validate_monorepo.py

# 2. Typecheck, lint & run Vitest unit suite (including restaurant-discovery.test.ts)
pnpm install
pnpm ci:check

# 3. Live API smoke test (PowerShell)
Invoke-RestMethod "http://localhost:4000/api/restaurants?city=Bengaluru&diet=veg&excludeAllergens=peanuts&maxPrice=300&minSpiceLevel=4&maxEtaMinutes=30&sortBy=eta_asc"
```

## 7. Next-Step Dependencies (Element 10)

- **Next Step (Step 5.2 — Menu Service):** Build `packages/commerce/src/menuService.ts` + `GET /api/restaurants/:id/menu` & `GET /api/dishes/:id`, organizing menus into logical categories, surfacing dish-level dietary/allergen/spice/prep/availability flags grounded strictly in the dataset, and wiring the `get_menu` MCP tool live.
