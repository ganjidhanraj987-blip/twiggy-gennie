import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildActiveFilterPills,
  countActiveDiscoveryFilters,
  DATASET_CUISINES,
  DEFAULT_DISCOVERY_FILTERS,
  discoveryFiltersToApiQuery,
  discoveryFiltersToSearchParams,
  formatHonestAllergenNotice,
  parseDiscoveryFiltersFromSearchParams,
  type DiscoveryFilterState,
} from "../../apps/web/src/components/discovery/discoveryFilters";

describe("Phase 09 · Step 9.5 — Consumer Food Discovery UX & Grounded Dish Honesty", () => {
  it("matches all 8 verified cuisines in the normalized 120-restaurant dataset", () => {
    const rests = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), "dataset/processed/restaurants.normalized.json"),
        "utf-8",
      ),
    ) as Array<{ cuisine: string }>;
    const uniqueDatasetCuisines = Array.from(new Set(rests.map((r) => r.cuisine))).sort();
    expect([...DATASET_CUISINES].sort()).toEqual(uniqueDatasetCuisines);
  });

  it("round-trips filter drawer state cleanly through URL query parameters and API query objects", () => {
    const custom: DiscoveryFilterState = {
      ...DEFAULT_DISCOVERY_FILTERS,
      query: "dosa",
      city: "Hyderabad",
      cuisine: "South Indian",
      diet: "veg",
      excludeAllergens: ["peanut", "dairy"],
      maxPriceBand: 2,
      maxBudget: 300,
      minRating: 4.0,
      maxEtaMinutes: 30,
      spice: "spicy",
      openOnly: false,
      sortBy: "eta_asc",
      page: 2,
    };

    expect(countActiveDiscoveryFilters(DEFAULT_DISCOVERY_FILTERS)).toBe(0);
    expect(countActiveDiscoveryFilters(custom)).toBe(11);

    const pills = buildActiveFilterPills(custom);
    expect(pills.map((p) => p.label)).toContain("City: Hyderabad");
    expect(pills.map((p) => p.label)).toContain("No peanut");
    expect(pills.map((p) => p.label)).toContain("ETA ≤ 30 min");
    expect(pills.map((p) => p.label)).toContain("Rated 4.0+ stars");

    const sp = discoveryFiltersToSearchParams(custom);
    const hydrated = parseDiscoveryFiltersFromSearchParams(sp);
    expect(hydrated).toEqual(custom);

    const apiQuery = discoveryFiltersToApiQuery(custom);
    expect(apiQuery).toMatchObject({
      query: "dosa",
      city: "Hyderabad",
      cuisine: "South Indian",
      diet: "veg",
      excludeAllergens: ["peanut", "dairy"],
      maxPriceBand: 2,
      maxBudget: 300,
      minRating: 4.0,
      maxEtaMinutes: 30,
      minSpiceLevel: 3,
      openOnly: false,
      sortBy: "eta_asc",
      page: 2,
    });
  });

  it("enforces honest dataset allergen disclosure and never fabricates allergen-free claims", () => {
    const emptyNotice = formatHonestAllergenNotice([]);
    expect(emptyNotice).toContain("No listed allergens in dataset");
    expect(emptyNotice.toLowerCase()).not.toContain("allergen-free");

    const datasetProvided = formatHonestAllergenNotice([], "No listed allergens in dataset");
    expect(datasetProvided).toBe("No listed allergens in dataset");

    const listed = formatHonestAllergenNotice(["dairy", "peanut"]);
    expect(listed).toBe("Listed allergens: dairy, peanut");

    // Verify /restaurants/[id]/page.tsx calls the real restaurantsApi.getMenu() method
    const menuPageSrc = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/app/restaurants/[id]/page.tsx"),
      "utf-8",
    );
    expect(menuPageSrc).toContain("restaurantsApi.getMenu(");
    expect(menuPageSrc).not.toContain("restaurantsApi.menu(");
  });
});
