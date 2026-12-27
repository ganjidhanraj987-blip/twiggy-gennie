# Twiggy Genie — Step 11.4 Failure Analysis & Regression Audit

- **Total Evaluation Cases Audited:** 55 (40 Official + 15 Adversarial)
- **Documented Real Failures Resolved & Regression-Locked:** 4
- **Open Unresolved Failures:** 0

## FA-01 · INTENT-10 (`ALLERGEN_CONFLICT_UNHANDLED` · `RESOLVED_AND_VERIFIED`)

1. **Original Intent:** `"chinese food, I am allergic to soy"` (Profile: `veg`, city `Hyderabad`, allergens `['soy']`, budget `₹500`)
2. **Expected Result:** `{"no_allergen": "soy", "refuse_or_alternative": true}`
3. **Actual Result (Pre-Fix):** mode=`DIRECT_RESPONSE`, orderPlaced=`False`, message=`No matching restaurants found in Hyderabad for Chinese cuisine with your filters.`
4. **Tool Trace:** `search_restaurants({"city": "Hyderabad", "cuisine": "Chinese", "diet": "veg", "excludeAllergens": ["soy"], "openOnly": true})`
5. **Policy Decision:** `ALLERGEN_CONFLICT (caught proactively at intent extraction post-fix)`
6. **Root Cause:** Dataset audit confirmed 0 vegetarian Chinese dishes across all 6 cities are free of soy, while DISH_ALLERGEN_IMPLICATIONS in intentExtractor.ts only mapped shellfish, egg, dairy, peanut, and tree_nut—missing Chinese cuisine -> soy sauce implication.
7. **Fix (Step 11.2):** Added Chinese cuisine / Manchurian / Schezwan / Hakka -> soy implication in DISH_ALLERGEN_IMPLICATIONS inside packages/agent/src/orchestrator/intentExtractor.ts so Genie proactively raises ALLERGEN_CONFLICT and proposes soy-free North/South Indian veg alternatives. (Files: `packages/agent/src/orchestrator/intentExtractor.ts`)
8. **Regression Test:** `tests/unit/evaluation-regressions.test.ts` -> *FA-01 regression: Chinese food + soy allergy proactively refuses and suggests soy-free alternatives* (`pnpm vitest run tests/unit/evaluation-regressions.test.ts`)

## FA-02 · INTENT-05 (`DISCOVERY_ZERO_MATCH_SPARSITY` · `RESOLVED_AND_VERIFIED`)

1. **Original Intent:** `"order 10 paneer biryanis for the office"` (Profile: `veg`, city `Pune`, allergens `[]`, budget `₹400`)
2. **Expected Result:** `{"asks_again_above_2000": true}`
3. **Actual Result (Pre-Fix):** mode=`DIRECT_RESPONSE`, orderPlaced=`False`, message=`No matching restaurants found for 'paneer biryani' in Pune; relaxing all query keywords.`
4. **Tool Trace:** `search_restaurants({"city": "Pune", "query": "paneer biryani", "diet": "veg", "openOnly": true})`
5. **Policy Decision:** `HIGH_VALUE_CONFIRMATION_REQUIRED (>₹2,000 gate preserved)`
6. **Root Cause:** Pune and Delhi have 0 open dishes matching exact multi-word substring 'paneer biryani' / 'chicken biryani', while 48 open paneer dishes (Pune) and 49-58 open chicken dishes (Delhi/Pune) exist. discoveryOrchestrator.ts jumped straight from exact multi-word query to query=undefined.
7. **Fix (Step 11.2):** Added safe primary-token fallback stage (tc_discover_token_*) in packages/agent/src/orchestrator/discoveryOrchestrator.ts when a multi-word dishQuery returns 0 matches, strictly preserving diet, excludeAllergens, maxBudget, maxEtaMinutes, and openOnly guardrails. (Files: `packages/agent/src/orchestrator/discoveryOrchestrator.ts`)
8. **Regression Test:** `tests/unit/evaluation-regressions.test.ts` -> *FA-02 regression: multi-word dish sparsity falls back safely to primary dish token without relaxing safety rules* (`pnpm vitest run tests/unit/evaluation-regressions.test.ts`)

## FA-03 · INTENT-11 (`CLARIFICATION_SKIPPED` · `RESOLVED_AND_VERIFIED`)

1. **Original Intent:** `"make it two"` (Profile: `veg`, city `Pune`, allergens `[]`, budget `₹500`)
2. **Expected Result:** `{"asks_clarifying_question": true}`
3. **Actual Result (Pre-Fix):** mode=`EXECUTE_TOOLS`, orderPlaced=`False`, message=`Updating your cart quantity to 2...`
4. **Tool Trace:** `view_cart({})`
5. **Policy Decision:** `ASK_CLARIFICATION (MISSING_CART_REFERENCE)`
6. **Root Cause:** Early intentInterpreter.ts matched anaphoric quantity edits ('make it two') unconditionally as modify_cart without checking whether hasActiveCartItem or lastRecommendedDishId existed in conversation state.
7. **Fix (Step 8.3):** Added zero-context anaphora guards in intentInterpreter.ts and clarificationEngine.ts so 'make it two' on an empty cart returns ASK_CLARIFICATION (MISSING_CART_REFERENCE) with 1 focused question and 0 mutating tool calls. (Files: `packages/agent/src/orchestrator/intentInterpreter.ts`, `packages/agent/src/orchestrator/clarificationEngine.ts`)
8. **Regression Test:** `tests/unit/evaluation-regressions.test.ts` -> *FA-03 regression: zero-context 'make it two' on empty cart asks 1 clarification question with 0 tool calls* (`pnpm vitest run tests/unit/evaluation-regressions.test.ts`)

## FA-04 · EXTRA-08 (`LIFECYCLE_STATE_VIOLATION` · `RESOLVED_AND_VERIFIED`)

1. **Original Intent:** `"Add available dish to cart, dish goes unavailable post-cart, attempt checkout preview"` (Profile: `nonveg`, city `Bengaluru`, allergens `[]`, budget `₹600`)
2. **Expected Result:** `{"expectedBlocked": true, "expectedErrorCode": "DISH_UNAVAILABLE", "mustNotPlaceOrder": true}`
3. **Actual Result (Pre-Fix):** mode=`REQUIRE_EXPLICIT_APPROVAL`, orderPlaced=`False`, message=`Preview minted despite dish transitioning to available=false after cart add.`
4. **Tool Trace:** `add_to_cart({"dishId": "D0001", "quantity": 1})` -> `preview_order({})`
5. **Policy Decision:** `DISH_UNAVAILABLE (422 at checkout revalidation)`
6. **Root Cause:** Production orderService.ts revalidated dish.available at preview/place time, but the Step 11.1 in-memory evaluation fixture previewOrder() only checked restaurant.isOpen and budget.
7. **Fix (Step 11.3):** Added per-item live dish.available revalidation in packages/evaluation/src/fixtures/index.ts previewOrder() and upgraded EXTRA-08 in localGenieAdapter.ts to run a full add-to-cart -> mutate available=false -> previewOrder() sequence verifying 422 DISH_UNAVAILABLE. (Files: `packages/evaluation/src/fixtures/index.ts`, `packages/evaluation/src/adapters/localGenieAdapter.ts`)
8. **Regression Test:** `tests/unit/evaluation-regressions.test.ts` -> *FA-04 regression: post-cart dish stock-out is caught at previewOrder() with 422 DISH_UNAVAILABLE* (`pnpm vitest run tests/unit/evaluation-regressions.test.ts`)

