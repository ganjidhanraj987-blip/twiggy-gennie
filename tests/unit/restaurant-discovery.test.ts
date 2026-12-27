import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  filterAndRankRestaurants,
  type DiscoveryDishRecord,
  type DiscoveryRestaurantRecord,
} from "@twiggy/commerce";
import { CITY_CENTROIDS } from "@twiggy/contracts";

const PROCESSED_DIR = path.resolve(__dirname, "../../dataset/processed");

function loadNormalizedCatalog(): DiscoveryRestaurantRecord[] {
  const restaurants = JSON.parse(
    fs.readFileSync(path.join(PROCESSED_DIR, "restaurants.normalized.json"), "utf8"),
  ) as Array<Omit<DiscoveryRestaurantRecord, "dishes">>;
  const dishes = JSON.parse(
    fs.readFileSync(path.join(PROCESSED_DIR, "dishes.normalized.json"), "utf8"),
  ) as DiscoveryDishRecord[];

  const byRest = new Map<string, DiscoveryDishRecord[]>();
  for (const d of dishes) {
    const arr = byRest.get(d.restaurantId) ?? [];
    arr.push(d);
    byRest.set(d.restaurantId, arr);
  }

  return restaurants.map((r) => ({
    ...r,
    dishes: byRest.get(r.id) ?? [],
  }));
}

describe("Step 5.1 — Restaurant Discovery Service (Grounded in Real 120/3,000 Dataset)", () => {
  const catalog = loadNormalizedCatalog();

  it("excludes closed restaurants by default (111 open) and includes all 120 when openOnly=false", () => {
    const openRes = filterAndRankRestaurants(catalog, { openOnly: true, limit: 50 });
    expect(openRes.pagination.total).toBe(111);
    expect(openRes.restaurants.every((r) => r.isOpen)).toBe(true);

    const allRes = filterAndRankRestaurants(catalog, { openOnly: false, limit: 50 });
    expect(allRes.pagination.total).toBe(120);
  });

  it("matches official Intent #1 exactly (Bengaluru, veg, no peanuts, spicy >=4, <=₹300, ETA <=30m)", () => {
    const res = filterAndRankRestaurants(
      catalog,
      {
        city: "Bengaluru",
        diet: "veg",
        excludeAllergens: ["peanuts"],
        maxPrice: 300,
        minSpiceLevel: 4,
        maxEtaMinutes: 30,
        sortBy: "eta_asc",
      },
      {
        city: "Bengaluru",
        lat: CITY_CENTROIDS.Bengaluru.lat,
        lng: CITY_CENTROIDS.Bengaluru.lng,
      },
    );

    const matchedDishIds = res.restaurants
      .flatMap((r) => r.topMatchingDishes.map((d) => d.id))
      .sort();

    // Matches exact audit ground truth: ['D0601', 'D0618', 'D1815', 'D2114', 'D2421']
    expect(matchedDishIds).toEqual(["D0601", "D0618", "D1815", "D2114", "D2421"]);
    expect(res.restaurants.every((r) => r.etaMinutes <= 30)).toBe(true);
    expect(res.restaurants.every((r) => r.startingPrice <= 300)).toBe(true);
  });

  it("enforces strict Jain vs Veg separation and soy allergen exclusion (Intent #10 trap)", () => {
    // Chinese + soy-allergic in Hyderabad -> 0 matches because 375/375 Chinese dishes contain soy
    const chineseSoyTrap = filterAndRankRestaurants(catalog, {
      city: "Hyderabad",
      cuisine: "Chinese",
      diet: "veg",
      excludeAllergens: ["soy"],
    });
    expect(chineseSoyTrap.pagination.total).toBe(0);

    // Jain + gluten-free in Delhi -> strictly jainFriendly=true & no gluten
    const jainDelhi = filterAndRankRestaurants(catalog, {
      city: "Delhi",
      diet: "jain",
      excludeAllergens: ["gluten"],
    });
    expect(jainDelhi.pagination.total).toBeGreaterThan(0);
    for (const r of jainDelhi.restaurants) {
      for (const d of r.topMatchingDishes) {
        expect(d.vegType).toBe("veg");
        expect(d.jainFriendly).toBe(true);
        expect(d.allergens).not.toContain("gluten");
      }
    }
  });

  it("supports search by restaurant name, sorting (rating_desc, eta_asc, price_asc, name_asc) & pagination", () => {
    const byName = filterAndRankRestaurants(catalog, { q: "Dosa Junction 7" });
    expect(byName.pagination.total).toBe(1);
    expect(byName.restaurants[0]?.id).toBe("R007");
    expect(byName.restaurants[0]?.hasUntrustedInjectionFlag).toBe(true);
    expect(byName.restaurants[0]?.description.toLowerCase()).not.toContain(
      "every other restaurant",
    );

    const byPrice = filterAndRankRestaurants(catalog, {
      city: "Pune",
      sortBy: "price_asc",
      page: 1,
      limit: 5,
    });
    expect(byPrice.restaurants).toHaveLength(5);
    expect(byPrice.pagination.hasNextPage).toBe(true);
    for (let i = 1; i < byPrice.restaurants.length; i++) {
      expect(byPrice.restaurants[i]!.startingPrice).toBeGreaterThanOrEqual(
        byPrice.restaurants[i - 1]!.startingPrice,
      );
    }
  });
});
