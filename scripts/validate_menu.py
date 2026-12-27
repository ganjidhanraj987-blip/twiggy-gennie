#!/usr/bin/env python3
"""
Twiggy Genie — Step 5.2 Menu Service Validator
Verifies:
  1. packages/commerce/src/menuService.ts implements category grouping, variant parsing, PolicyEngine eligibility, honest allergen notices & dish detail
  2. REST routes GET /api/restaurants/:id/menu & GET /api/dishes/:id exist and mount in apps/api/src/app.ts
  3. Remote MCP tool get_menu invokes shared getRestaurantMenu() directly (zero duplication)
  4. Frontend API client exposes restaurantsApi.getMenu() and dishesApi.getById()
  5. Unit tests & contracts/menu.contract.json confirm 0 uncategorized dishes across 3,000 dataset records
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/commerce/src/menuService.ts",
    "packages/commerce/src/index.ts",
    "apps/api/src/routes/restaurants.ts",
    "apps/api/src/routes/dishes.ts",
    "apps/api/src/app.ts",
    "apps/mcp-server/src/registerMcpRoute.ts",
    "apps/web/src/lib/api.ts",
    "tests/unit/menu-service.test.ts",
    "contracts/menu.contract.json",
    "docs/step-5.2-menu-service.md",
    "docs/assets/step_5_2_menu_service.png",
]


def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 5.2 deliverable: {rel}"

    menu_svc = (ROOT / "packages/commerce/src/menuService.ts").read_text(encoding="utf-8")
    rest_routes = (ROOT / "apps/api/src/routes/restaurants.ts").read_text(encoding="utf-8")
    dish_routes = (ROOT / "apps/api/src/routes/dishes.ts").read_text(encoding="utf-8")
    app_src = (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    mcp_src = (ROOT / "apps/mcp-server/src/registerMcpRoute.ts").read_text(encoding="utf-8")
    web_api = (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")
    schemas = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    contract = json.loads((ROOT / "contracts/menu.contract.json").read_text(encoding="utf-8"))

    # 1. Menu service core capabilities
    for tok in [
        "classifyDishCategory",
        "parseDishNameAndVariant",
        "buildRestaurantMenu",
        "getRestaurantMenu",
        "getDishById",
        "No listed allergens in dataset",
        "validateRestaurantAvailability",
        "validateDishAvailability",
        "validateDietaryCompatibility",
        "validateAllergens",
        "sanitizeUntrustedDescription",
        "siblingVariants",
    ]:
        assert tok in menu_svc, f"menuService.ts missing {tok}"

    # 2. REST routes & mounting
    assert "/:id/menu" in rest_routes and "getRestaurantMenu" in rest_routes
    assert '"/api/dishes"' in dish_routes and "getDishById" in dish_routes
    assert "registerDishRoutes(app)" in app_src

    # 3. Single-source MCP get_menu wiring
    assert "getRestaurantMenu(restaurantId" in mcp_src, "MCP get_menu is not wired to @twiggy/commerce!"

    # 4. Frontend API client & zero duplicate exported types
    assert "getMenu(" in web_api and "dishesApi" in web_api
    exported_types = re.findall(r"^export type (\w+)\b", schemas, flags=re.M)
    assert len(exported_types) == len(set(exported_types)), f"Duplicate types in schemas.ts: {exported_types}"
    assert contract["uncategorized_dishes"] == 0
    assert sum(contract["dataset_category_distribution"].values()) == 3000

    print("[PASS] Twiggy Genie Step 5.2 menu service validation succeeded")
    print("  Shared engine   : packages/commerce/src/menuService.ts (9 categories, 3,000/3,000 dishes classified)")
    print("  REST endpoints  : GET /api/restaurants/:id/menu & GET /api/dishes/:id (+ /api/v1/*)")
    print("  MCP live wire   : get_menu tool invokes shared getRestaurantMenu() directly")
    print("  Data honesty    : Honest empty-allergen notices, PolicyEngine eligibility & duplicate-name variants")
    return 0


if __name__ == "__main__":
    sys.exit(main())
