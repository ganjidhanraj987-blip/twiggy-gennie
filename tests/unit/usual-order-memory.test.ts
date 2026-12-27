import { describe, expect, it } from "vitest";
import {
  detectUsualOrderIntent,
  formatUsualOrderAssistantReply,
  runGenieTurn,
  verifyUsualOrderCandidates,
  type ConfirmedOrderForUsualRecord,
  type GenieUserSafetyProfile,
  type LiveUsualCatalogRestaurant,
} from "@twiggy/agent";
import { UsualOrderResponseSchema } from "@twiggy/contracts";

describe('Phase 10 · Step 10.2 — Preference Memory ("Your usual order from Meghana\'s?")', () => {
  const meghanaHistory: ConfirmedOrderForUsualRecord[] = [
    {
      id: "ord_m1",
      status: "DELIVERED",
      restaurantId: "R_MEGHANA",
      restaurantName: "Meghana Foods",
      restaurantCity: "Bengaluru",
      restaurantCuisine: "Biryani",
      placedAt: "2026-12-22T19:00:00.000Z",
      items: [
        { dishId: "D_PANEER_BIR", dishName: "Paneer Dum Biryani", quantity: 1, unitPriceInr: 280 },
        { dishId: "D_CHICKEN_65", dishName: "Chicken 65 Starter", quantity: 1, unitPriceInr: 240 },
      ],
    },
    {
      id: "ord_m2",
      status: "DELIVERED",
      restaurantId: "R_MEGHANA",
      restaurantName: "Meghana Foods",
      restaurantCity: "Bengaluru",
      restaurantCuisine: "Biryani",
      placedAt: "2026-12-20T19:00:00.000Z",
      items: [
        { dishId: "D_PANEER_BIR", dishName: "Paneer Dum Biryani", quantity: 1, unitPriceInr: 280 },
      ],
    },
    {
      // Cancelled order MUST NEVER be used for usual-order suggestions
      id: "ord_cancelled",
      status: "CANCELLED",
      restaurantId: "R_CANCELLED",
      restaurantName: "Cancelled Kitchen",
      restaurantCity: "Bengaluru",
      restaurantCuisine: "Chinese",
      placedAt: "2026-12-23T10:00:00.000Z",
      items: [{ dishId: "D_NOODLES", dishName: "Hakka Noodles", quantity: 1, unitPriceInr: 180 }],
    },
  ];

  const makeLiveCatalog = (overrides?: {
    isOpen?: boolean;
    paneerPrice?: number;
    paneerAvailable?: boolean;
    paneerAllergens?: string[];
  }): Map<string, LiveUsualCatalogRestaurant> =>
    new Map([
      [
        "R_MEGHANA",
        {
          id: "R_MEGHANA",
          name: "Meghana Foods",
          city: "Bengaluru",
          cuisine: "Biryani",
          isOpen: overrides?.isOpen ?? true,
          estimatedMinutes: 26,
          dishes: [
            {
              id: "D_PANEER_BIR",
              restaurantId: "R_MEGHANA",
              name: "Paneer Dum Biryani",
              price: overrides?.paneerPrice ?? 300, // +₹20 price drift
              vegType: "veg",
              jainFriendly: false,
              allergens: overrides?.paneerAllergens ?? ["dairy"],
              allergenNotice: "Contains: dairy",
              available: overrides?.paneerAvailable ?? true,
            },
            {
              id: "D_CHICKEN_65",
              restaurantId: "R_MEGHANA",
              name: "Chicken 65 Starter",
              price: 240,
              vegType: "nonveg",
              jainFriendly: false,
              allergens: [],
              allergenNotice: "No listed allergens in dataset",
              available: true,
            },
          ],
        },
      ],
    ]);

  it('detects "Your usual order from Meghana\'s?" and Hinglish/English reorder variants', () => {
    const q1 = detectUsualOrderIntent("Your usual order from Meghana's?");
    expect(q1.isUsualOrderRequest).toBe(true);
    expect(q1.restaurantQuery).toBe("Meghana's");

    const q2 = detectUsualOrderIntent("Repeat my last order from Spice House please");
    expect(q2.isUsualOrderRequest).toBe(true);
    expect(q2.restaurantQuery).toBe("Spice House");

    const q3 = detectUsualOrderIntent("Mera usual order mangwa do");
    expect(q3.isUsualOrderRequest).toBe(true);
    expect(q3.restaurantQuery).toBeNull();

    const normal = detectUsualOrderIntent("Show me spicy veg food under 300");
    expect(normal.isUsualOrderRequest).toBe(false);
  });

  it("retrieves Meghana's history, flags price drift, excludes cancelled orders & passes full safety checks for nonveg user", () => {
    const nonVegProfile: GenieUserSafetyProfile = {
      userId: "u_usual_1",
      city: "Bengaluru",
      diet: "nonveg",
      allergens: [],
      defaultBudget: 800,
    };

    const res = UsualOrderResponseSchema.parse(
      verifyUsualOrderCandidates({
        profile: nonVegProfile,
        confirmedOrders: meghanaHistory,
        liveCatalogByRestaurantId: makeLiveCatalog({ paneerPrice: 300 }),
        restaurantQuery: "Meghana's",
      }),
    );

    expect(res.totalConfirmedOrdersScanned).toBe(2); // Cancelled order excluded!
    expect(res.suggestions).toHaveLength(1);
    const sug = res.suggestions[0]!;
    expect(sug.promptText).toBe("Your usual order from Meghana Foods?");
    expect(sug.orderCount).toBe(2);
    expect(sug.readiness).toBe("READY");
    expect(sug.eligibleItemCount).toBe(2);

    const paneer = sug.items.find((i) => i.dishId === "D_PANEER_BIR")!;
    expect(paneer.status).toBe("PRICE_CHANGED");
    expect(paneer.historicalUnitPriceInr).toBe(280);
    expect(paneer.currentUnitPriceInr).toBe(300);
    expect(paneer.priceDeltaInr).toBe(20);
    // Live subtotal uses current ₹300 + ₹240 = ₹540 (FREE delivery >= ₹499, + 5% GST ₹27 = ₹567)
    expect(sug.estimatedPricing.subtotal).toBe(540);
    expect(sug.estimatedPricing.total).toBe(567);
  });

  it("reapplies CURRENT dietary & allergen safety rules when profile tightened after historical order", () => {
    // User switched to VEGETARIAN + DAIRY allergy AFTER placing their old Meghana order!
    const tightenedProfile: GenieUserSafetyProfile = {
      userId: "u_usual_tight",
      city: "Bengaluru",
      diet: "veg",
      allergens: ["dairy"],
      defaultBudget: 600,
    };

    const res = UsualOrderResponseSchema.parse(
      verifyUsualOrderCandidates({
        profile: tightenedProfile,
        confirmedOrders: meghanaHistory,
        liveCatalogByRestaurantId: makeLiveCatalog(),
        restaurantQuery: "Meghana's",
      }),
    );

    const sug = res.suggestions[0]!;
    expect(sug.readiness).toBe("BLOCKED_BY_SAFETY");
    expect(sug.eligibleItemCount).toBe(0);
    expect(sug.blockedOrUnavailableCount).toBe(2);

    const chicken = sug.items.find((i) => i.dishId === "D_CHICKEN_65")!;
    expect(chicken.status).toBe("BLOCKED_BY_SAFETY_POLICY");
    expect(chicken.policyViolationCode).toBe("DIET_VIOLATION");

    const paneer = sug.items.find((i) => i.dishId === "D_PANEER_BIR")!;
    expect(paneer.status).toBe("BLOCKED_BY_SAFETY_POLICY");
    expect(paneer.policyViolationCode).toBe("ALLERGEN_CONFLICT");

    const reply = formatUsualOrderAssistantReply(res);
    expect(reply).toContain("[BLOCKED]");
    expect(reply).toContain("safe alternatives");
  });

  it("detects closed restaurants & unavailable dishes cleanly and integrates with runGenieTurn()", async () => {
    const vegProfile: GenieUserSafetyProfile = {
      userId: "u_usual_veg",
      city: "Bengaluru",
      diet: "veg",
      allergens: [],
      defaultBudget: 600,
    };

    // 1. Restaurant closed -> readiness RESTAURANT_CLOSED
    const closedRes = verifyUsualOrderCandidates({
      profile: vegProfile,
      confirmedOrders: meghanaHistory,
      liveCatalogByRestaurantId: makeLiveCatalog({ isOpen: false }),
      restaurantQuery: "Meghana's",
    });
    expect(closedRes.suggestions[0]?.readiness).toBe("RESTAURANT_CLOSED");

    // 2. Open restaurant, veg user -> Paneer Biryani eligible, Chicken 65 blocked -> PARTIALLY_AVAILABLE
    const partialRes = verifyUsualOrderCandidates({
      profile: vegProfile,
      confirmedOrders: meghanaHistory,
      liveCatalogByRestaurantId: makeLiveCatalog({ isOpen: true }),
      restaurantQuery: "Meghana's",
    });
    expect(partialRes.suggestions[0]?.readiness).toBe("PARTIALLY_AVAILABLE");
    expect(partialRes.suggestions[0]?.eligibleItemCount).toBe(1);

    // 3. Conversational turn in runGenieTurn() surfaces verified usual-order reply directly
    const turn = await runGenieTurn({
      userId: vegProfile.userId,
      message: "Order my usual from Meghana's",
      profile: vegProfile,
      usualOrderLookup: partialRes,
    });
    expect(turn.assistantMessage).toContain("Your usual order from Meghana Foods?");
    expect(turn.assistantMessage).toContain("Paneer Dum Biryani");
    expect(turn.assistantMessage).toContain("[BLOCKED]");
  });
});
