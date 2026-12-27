# Step 5.3 — Deterministic Delivery Estimation Service (`ETA = PreparationTime + TravelTime`)

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 05 (Commerce Backend Engineering) → Step 5.3  
**Machine-Readable Contract:** `contracts/delivery.contract.json`  
**Visual Model & 120-Restaurant Envelope:** `docs/assets/step_5_3_delivery_estimation.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Consolidate a single, deterministic distance-based delivery estimation model powering **both** API filters (`maxEtaMinutes`) and displayed ETAs across discovery, menus, dish details, the dedicated estimate endpoint, cart previews, and placed orders:

$$\text{ETA} = \text{PreparationTime} + \left\lceil \frac{\text{HaversineKm}(\text{origin}, \text{restaurant})}{\text{DELIVERY\_SPEED\_KMH}} \times 60 \right\rceil + \text{DELIVERY\_HANDLING\_MINUTES}$$

- **Deterministic 3-tier origin lookup:** Explicit `lat`/`lng` → Authenticated `UserProfile` coordinates (when matching city) → Deterministic 6-city centroid (`CITY_CENTROIDS[city]`).
- **Configurable average travel speed:** `DELIVERY_SPEED_KMH` (default `25 km/h`, validated in `ServerEnvSchema`).
- **Consistent optional handling allowance:** `DELIVERY_HANDLING_MINUTES` (default `0`, validated `0..30` in `ServerEnvSchema`); when configured above `0`, it is applied uniformly across discovery filters, menu ETAs, delivery estimates, and checkout.
- **Multi-item cart prep aggregation:** `aggregatePreparationMinutes()` uses parallel kitchen `max(prepMinutes)` across dishes in an order rather than naive sequential summation.

## 2. Verified 6-City Dataset ETA Benchmarks (25 km/h, 0m Handling) (Element 2)

| City      | Mean Distance | Max Distance | Mean Travel Time | Fastest-Dish ETA Range |
| :-------- | :-----------: | :----------: | :--------------: | :--------------------: |
| Bengaluru |    6.71 km    |   10.28 km   |     16.6 min     |       15–35 min        |
| Chennai   |    6.45 km    |   12.23 km   |     16.0 min     |       15–40 min        |
| Delhi     |    5.31 km    |    8.9 km    |     13.2 min     |       15–32 min        |
| Hyderabad |    7.26 km    |   11.34 km   |     17.9 min     |       17–38 min        |
| Mumbai    |    6.1 km     |   12.0 km    |     15.1 min     |       15–39 min        |
| Pune      |    6.1 km     |   8.87 km    |     15.1 min     |       14–32 min        |

## 3. File & Folder Structure Added/Updated in Step 5.3 (Element 3)

- `packages/contracts/src/constants.ts` & `schemas.ts` — Added `DEFAULT_DELIVERY_HANDLING_MINUTES`, `DeliveryOriginSourceSchema`, `DeliveryEstimateQuerySchema`, `DeliveryEtaModelSchema`
- `packages/shared/src/env.ts` & `geo.ts` — Added `DELIVERY_HANDLING_MINUTES` env validation, `handlingMinutes` support in `calculateDeliveryEtaMinutes()`, and `formatDeliveryEtaFormula()`
- `packages/commerce/src/deliveryService.ts` & `index.ts` — `getDeliveryModelConfig()`, `resolveCustomerDeliveryOrigin()`, `aggregatePreparationMinutes()`, `estimateDeliveryForCoordinates()`, `estimateDeliveryForRestaurant()`
- Refactored `packages/commerce/src/discoveryService.ts` & `menuService.ts` to delegate 100% of origin resolution and ETA calculations to `deliveryService.ts` (zero formula drift)
- `apps/api/src/routes/delivery.ts` & `apps/api/src/app.ts` — Mounted `GET /api/delivery/estimate` (+ `/api/v1/delivery/estimate`)
- `apps/web/src/lib/api.ts` — Added typed `deliveryApi.estimate()`
- `tests/unit/delivery-estimation.test.ts`, `contracts/delivery.contract.json`, `docs/assets/step_5_3_delivery_estimation.png`, `docs/step-5.3-delivery-estimation.md`, `scripts/validate_delivery.py`

## 4. API Contract (Element 6)

| Method & Path                |      Auth      | Query Parameters                                                                 | Response (`200`)                                                                                                                                                  |
| :--------------------------- | :------------: | :------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/delivery/estimate` | `optionalAuth` | `restaurantId` (required), `dishIds?` (comma-separated), `city?`, `lat?`, `lng?` | `{ restaurant, dishesConsidered, prepAggregationRule, preparationMinutes, distanceKm, travelMinutes, handlingMinutes, etaMinutes, estimatedArrivalAt, etaModel }` |

## 5. Testing Commands & Acceptance Criteria (Element 9)

```powershell
# 1. Automated Step 5.3 + monorepo integrity validators
python scripts/validate_delivery.py
python scripts/validate_monorepo.py

# 2. Typecheck, lint & run Vitest unit & parity tests (including delivery-estimation.test.ts)
pnpm ci:check

# 3. Live API smoke test (PowerShell)
Invoke-RestMethod "http://localhost:4000/api/delivery/estimate?restaurantId=R025&dishIds=D0601,D0618"
```

## 6. Next-Step Dependencies (Element 10)

- **Next Step (Step 5.4 — Cart Service):** Implement the transactional single-restaurant Cart Service (`packages/commerce/src/cartService.ts` + `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:id`, `DELETE /api/cart/items/:id`) enforcing `@twiggy/policy-engine`, single-restaurant constraints, `cart.version` increments, confirmation invalidation, delivery fee & total calculations, and live MCP `add_to_cart` + `view_cart` wiring.
