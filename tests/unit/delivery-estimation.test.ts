import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  aggregatePreparationMinutes,
  buildRestaurantMenu,
  estimateDeliveryForCoordinates,
  filterAndRankRestaurants,
  resolveCustomerDeliveryOrigin,
  type DiscoveryDishRecord,
  type DiscoveryRestaurantRecord,
} from "@twiggy/commerce";
import { CITY_CENTROIDS } from "@twiggy/contracts";

const PROCESSED_DIR = path.resolve(__dirname, "../../dataset/processed");

function loadCatalog(): DiscoveryRestaurantRecord[] {
  const rests = JSON.parse(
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
  return rests.map((r) => ({ ...r, dishes: byRest.get(r.id) ?? [] }));
}

describe("Step 5.3 — Deterministic Delivery Estimation & Cross-Surface ETA Parity", () => {
  const catalog = loadCatalog();

  it("enforces deterministic 3-tier origin lookup (explicit_coords > user_profile > city_centroid)", () => {
    const explicit = resolveCustomerDeliveryOrigin({
      targetCity: "Hyderabad",
      queryLat: 17.445,
      queryLng: 78.381,
      userContext: { city: "Hyderabad", lat: 17.39, lng: 78.48 },
    });
    expect(explicit.source).toBe("explicit_coords");
    expect(explicit.lat).toBe(17.445);

    const fromProfile = resolveCustomerDeliveryOrigin({
      targetCity: "Hyderabad",
      userContext: { city: "Hyderabad", lat: 17.41, lng: 78.45 },
    });
    expect(fromProfile.source).toBe("user_profile");
    expect(fromProfile.lat).toBe(17.41);

    // Switching city away from user's home city falls back cleanly to deterministic target city centroid
    const fromCentroid = resolveCustomerDeliveryOrigin({
      targetCity: "Mumbai",
      userContext: { city: "Hyderabad", lat: 17.41, lng: 78.45 },
    });
    expect(fromCentroid.source).toBe("city_centroid");
    expect(fromCentroid.lat).toBe(CITY_CENTROIDS.Mumbai.lat);
    expect(fromCentroid.lng).toBe(CITY_CENTROIDS.Mumbai.lng);
  });

  it("computes ETA = PreparationTime + TravelTime (+ consistent configurable handling allowance)", () => {
    const origin = resolveCustomerDeliveryOrigin({ targetCity: "Bengaluru" });
    const fixedNow = new Date("2026-12-23T12:00:00.000Z");

    const base = estimateDeliveryForCoordinates({
      preparationMinutes: 20,
      origin,
      restaurantLat: 12.95144, // R025
      restaurantLng: 77.6187,
      config: { speedKmh: 25, handlingMinutes: 0 },
      now: fixedNow,
    });

    expect(base.preparationMinutes).toBe(20);
    expect(base.handlingMinutes).toBe(0);
    expect(base.etaMinutes).toBe(base.preparationMinutes + base.travelMinutes);
    expect(base.etaModel.formula).toBe("prep_minutes + ceil((haversineKm / 25) * 60)");
    expect(base.estimatedArrivalAt).toBe(
      new Date(fixedNow.getTime() + base.etaMinutes * 60_000).toISOString(),
    );

    // Adding a consistent 5-minute handling allowance shifts ETA by exactly +5 across the formula
    const withHandling = estimateDeliveryForCoordinates({
      preparationMinutes: 20,
      origin,
      restaurantLat: 12.95144,
      restaurantLng: 77.6187,
      config: { speedKmh: 25, handlingMinutes: 5 },
      now: fixedNow,
    });
    expect(withHandling.handlingMinutes).toBe(5);
    expect(withHandling.etaMinutes).toBe(base.etaMinutes + 5);
    expect(withHandling.etaModel.formula).toContain("+ 5m_handling");
  });

  it("aggregates multi-item cart preparation time concurrently via max(prepMinutes)", () => {
    expect(aggregatePreparationMinutes([10, 25, 18])).toBe(25);
    expect(aggregatePreparationMinutes([12])).toBe(12);
    expect(aggregatePreparationMinutes([])).toBe(0);
  });

  it("guarantees 100% ETA parity across discovery filters, menu display, and direct delivery estimation", () => {
    const userCtx = {
      city: "Bengaluru" as const,
      lat: CITY_CENTROIDS.Bengaluru.lat,
      lng: CITY_CENTROIDS.Bengaluru.lng,
    };
    const cfg = { speedKmh: 25, handlingMinutes: 4 };

    const discovered = filterAndRankRestaurants(
      catalog,
      { city: "Bengaluru", maxEtaMinutes: 35, openOnly: true },
      userCtx,
      cfg,
    );
    expect(discovered.restaurants.length).toBeGreaterThan(0);

    for (const item of discovered.restaurants) {
      const sourceRest = catalog.find((r) => r.id === item.id)!;
      const menu = buildRestaurantMenu(sourceRest, {}, userCtx, cfg);
      const origin = resolveCustomerDeliveryOrigin({
        targetCity: "Bengaluru",
        userContext: userCtx,
      });
      const direct = estimateDeliveryForCoordinates({
        preparationMinutes: item.minPrepMinutes,
        origin,
        restaurantLat: sourceRest.lat,
        restaurantLng: sourceRest.lng,
        config: cfg,
      });

      expect(item.distanceKm).toBe(direct.distanceKm);
      expect(item.travelMinutes).toBe(direct.travelMinutes);
      expect(item.etaMinutes).toBe(direct.etaMinutes);
      expect(menu.restaurant.distanceKm).toBe(direct.distanceKm);
      expect(menu.restaurant.travelMinutes).toBe(direct.travelMinutes);

      // Verify every top matching dish ETA matches the menu dish ETA identically
      for (const topDish of item.topMatchingDishes) {
        const menuDish = menu.dishes.find((d) => d.id === topDish.id)!;
        expect(topDish.etaMinutes).toBe(menuDish.etaMinutes);
      }
    }
  });
});
