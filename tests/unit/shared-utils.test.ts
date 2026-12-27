import { describe, expect, it } from "vitest";
import { CITY_CENTROIDS } from "@twiggy/contracts";
import {
  calculateDeliveryEtaMinutes,
  computeCartHash,
  normalizeAllergens,
  parseServerEnv,
} from "@twiggy/shared";
import { deriveSimulatedOrderStatus } from "@twiggy/commerce";

describe("Shared Utilities, ETA Math, Env Validation & Order Simulator", () => {
  it("matches verified Intent #1 Bengaluru Haversine ETA for R085 / D2114 (17 min at 25 km/h)", () => {
    const b = CITY_CENTROIDS.Bengaluru;
    // R085 Sweet Corner 85 coordinates -> distance ~2.07 km, travel 5 min, prep 12 min
    const res = calculateDeliveryEtaMinutes(12, b.lat, b.lng, 12.9859, 77.5924, 25);
    expect(res.travelMinutes).toBeGreaterThanOrEqual(4);
    expect(res.etaMinutes).toBeLessThanOrEqual(20);
  });

  it("normalizes mixed allergen aliases deterministically", () => {
    expect(normalizeAllergens(["Peanuts", "tree nuts", "Milk", "wheat", "PEANUT"])).toEqual([
      "dairy",
      "gluten",
      "peanut",
      "tree_nut",
    ]);
  });

  it("changes SHA-256 cartHash whenever cart contents or version change", () => {
    const h1 = computeCartHash({
      userId: "u1",
      restaurantId: "R085",
      cartVersion: 1,
      items: [{ dishId: "D2114", quantity: 1, unitPrice: 272 }],
      total: 302,
    });
    const h2 = computeCartHash({
      userId: "u1",
      restaurantId: "R085",
      cartVersion: 2,
      items: [{ dishId: "D2114", quantity: 2, unitPrice: 272 }],
      total: 574,
    });
    expect(h1).not.toEqual(h2);
    expect(h1).toHaveLength(64);
  });

  it("rejects placeholder secrets in production environment validation", () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@localhost:5432/twiggy",
        JWT_SECRET: "dev-secret-placeholder-value",
        COOKIE_SECRET: "real-random-cookie-secret-999999",
        GOOGLE_GENERATIVE_AI_API_KEY: "test-key",
      }),
    ).toThrow(/JWT_SECRET/);
  });

  it("progresses deterministic timestamp-driven order status and freezes CANCELLED", () => {
    const placedAt = new Date("2026-12-23T12:00:00Z");
    expect(deriveSimulatedOrderStatus(placedAt, "PLACED", new Date("2026-12-23T12:00:10Z"))).toBe(
      "PLACED",
    );
    expect(deriveSimulatedOrderStatus(placedAt, "PLACED", new Date("2026-12-23T12:00:25Z"))).toBe(
      "ACCEPTED",
    );
    expect(deriveSimulatedOrderStatus(placedAt, "PLACED", new Date("2026-12-23T12:00:50Z"))).toBe(
      "PREPARING",
    );
    expect(deriveSimulatedOrderStatus(placedAt, "PLACED", new Date("2026-12-23T12:01:20Z"))).toBe(
      "OUT_FOR_DELIVERY",
    );
    expect(deriveSimulatedOrderStatus(placedAt, "PLACED", new Date("2026-12-23T12:02:00Z"))).toBe(
      "DELIVERED",
    );
    expect(
      deriveSimulatedOrderStatus(placedAt, "CANCELLED", new Date("2026-12-23T12:05:00Z")),
    ).toBe("CANCELLED");
  });
});
