import { describe, expect, it } from "vitest";
import { buildCartView, calculateCartTotals } from "@twiggy/commerce";

describe("Step 5.4 — Cart Service Pricing & Hydration", () => {
  it("returns zero totals for an empty cart", () => {
    const pricing = calculateCartTotals([]);
    expect(pricing.subtotal).toBe(0);
    expect(pricing.deliveryFee).toBe(0);
    expect(pricing.taxAmount).toBe(0);
    expect(pricing.total).toBe(0);
    expect(pricing.requiresHighValueConfirm).toBe(false);
  });

  it("calculates subtotal, delivery fee, configurable 5% GST, free delivery & >₹2,000 flag", () => {
    const regular = calculateCartTotals([{ unitPrice: 240, quantity: 1 }], {
      baseDeliveryFeeInr: 30,
      freeDeliveryThresholdInr: 499,
      taxEnabled: true,
      taxRatePercent: 5,
    });
    expect(regular.subtotal).toBe(240);
    expect(regular.deliveryFee).toBe(30);
    expect(regular.taxAmount).toBe(12);
    expect(regular.total).toBe(282);
    expect(regular.freeDeliveryApplied).toBe(false);

    const freeDel = calculateCartTotals([{ unitPrice: 260, quantity: 2 }], {
      baseDeliveryFeeInr: 30,
      freeDeliveryThresholdInr: 499,
      taxEnabled: true,
      taxRatePercent: 5,
    });
    expect(freeDel.freeDeliveryApplied).toBe(true);
    expect(freeDel.deliveryFee).toBe(0);

    const highVal = calculateCartTotals([{ unitPrice: 1100, quantity: 2 }], {
      baseDeliveryFeeInr: 30,
      freeDeliveryThresholdInr: 499,
      taxEnabled: true,
      taxRatePercent: 5,
    });
    expect(highVal.requiresHighValueConfirm).toBe(true);
  });

  it("hydrates CartView with deterministic SHA-256 cartHash, Haversine ETA & PolicyEngine checks", () => {
    const view = buildCartView({
      id: "cart_1",
      userId: "user_1",
      version: 2,
      updatedAt: new Date("2026-12-24T10:00:00Z"),
      profile: { userId: "user_1", diet: "veg", allergens: ["peanut"], defaultBudget: 500 },
      userLat: 17.38923,
      userLng: 78.48036,
      userCity: "Hyderabad",
      restaurant: {
        id: "R061",
        name: "Hyderabad Spice House",
        city: "Hyderabad",
        cuisine: "Biryani",
        isOpen: true,
        lat: 17.41,
        lng: 78.49,
      },
      items: [
        {
          id: "ci_1",
          quantity: 1,
          dish: {
            id: "D1501",
            restaurantId: "R061",
            name: "Paneer Dum Biryani",
            vegType: "veg",
            jainFriendly: false,
            allergens: ["dairy"],
            available: true,
            price: 240,
            prepMinutes: 18,
          },
        },
      ],
    });

    expect(view.isValidForCheckout).toBe(true);
    expect(view.cartHash).toHaveLength(64);
    expect(view.restaurant?.estimatedMinutes).toBeGreaterThan(18);
  });
});
