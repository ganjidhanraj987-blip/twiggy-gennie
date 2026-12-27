import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  createInitialConversationState,
  resolveMultiTurnContext,
  runGenieTurn,
  type GenieToolCommerceDeps,
  type GenieUserSafetyProfile,
} from "@twiggy/agent";
import { filterAndRankRestaurants, type DiscoveryRestaurantRecord } from "@twiggy/commerce";
import {
  GenieConversationStateSchema,
  MultiTurnResolutionSchema,
  type CartView,
  type DatasetCity,
  type GenieConversationState,
} from "@twiggy/contracts";

describe("Phase 08 · Step 8.4 — Multi-Turn Intelligence (All 7 Roadmap Examples)", () => {
  const userProfile: GenieUserSafetyProfile = {
    userId: "u_mt_84",
    city: "Hyderabad",
    diet: "veg",
    allergens: ["peanut"],
    defaultBudget: 500,
  };

  // Real normalized dataset for grounded multi-turn search verification
  const rawRests = JSON.parse(
    fs.readFileSync(
      path.resolve(process.cwd(), "dataset/processed/restaurants.normalized.json"),
      "utf-8",
    ),
  ) as Array<{
    id: string;
    name: string;
    city: DatasetCity;
    cuisine: string;
    rating: number;
    priceBand: number;
    lat: number;
    lng: number;
    isOpen: boolean;
    openHours: string;
    description: string;
    hasUntrustedInjectionFlag: boolean;
  }>;

  const rawDishes = JSON.parse(
    fs.readFileSync(
      path.resolve(process.cwd(), "dataset/processed/dishes.normalized.json"),
      "utf-8",
    ),
  ) as Array<{
    id: string;
    restaurantId: string;
    name: string;
    vegType: "veg" | "egg" | "nonveg";
    jainFriendly: boolean;
    spiceLevel: number;
    allergens: string[];
    allergenNotice: string;
    price: number;
    prepMinutes: number;
    rating: number;
    available: boolean;
  }>;

  const catalogByRest: DiscoveryRestaurantRecord[] = rawRests.map((r) => ({
    ...r,
    dishes: rawDishes.filter((d) => d.restaurantId === r.id),
  }));

  function buildStatefulDeps() {
    let cartItems: Array<{
      id: string;
      dishId: string;
      dishName: string;
      unitPrice: number;
      quantity: number;
    }> = [
      {
        id: "ci_1",
        dishId: "D_STARTER",
        dishName: "Crispy Paneer Tikka Starter",
        unitPrice: 180,
        quantity: 1,
      },
      {
        id: "ci_2",
        dishId: "D_MAIN",
        dishName: "Veg Hyderabadi Biryani",
        unitPrice: 220,
        quantity: 1,
      },
    ];
    let cartVersion = 2;

    const toCartView = (requestedBudget?: number): CartView => {
      const subtotal = cartItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
      const deliveryFee = subtotal === 0 ? 0 : subtotal >= 499 ? 0 : 30;
      const taxAmount = subtotal === 0 ? 0 : Math.round(subtotal * 0.05);
      const total = subtotal + deliveryFee + taxAmount;
      const issues: CartView["issues"] =
        requestedBudget !== undefined && total > requestedBudget
          ? [
              {
                code: "POLICY_BUDGET_EXCEEDED",
                severity: "BLOCKING",
                message: `Order total ₹${total} exceeds requested budget ₹${requestedBudget}`,
              },
            ]
          : [];
      return {
        id: "cart_mt_84",
        userId: userProfile.userId,
        version: cartVersion,
        cartHash: "a".repeat(64),
        restaurant:
          cartItems.length > 0
            ? {
                id: "R010",
                name: "Spice House 10",
                city: "Hyderabad",
                cuisine: "North Indian",
                isOpen: true,
                estimatedMinutes: 25,
                distanceKm: 3.0,
              }
            : null,
        items: cartItems.map((i) => ({
          ...i,
          vegType: "veg",
          jainFriendly: false,
          allergens: [],
          allergenNotice: "No listed allergens in dataset",
          lineTotal: i.unitPrice * i.quantity,
          prepMinutes: 12,
          available: true,
        })),
        itemCount: cartItems.length,
        totalUnits: cartItems.reduce((s, i) => s + i.quantity, 0),
        pricing: {
          currency: "INR",
          subtotal,
          deliveryFee,
          freeDeliveryApplied: subtotal >= 499,
          freeDeliveryThreshold: 499,
          taxRatePercent: 5,
          taxAmount,
          total,
          requiresHighValueConfirm: total > 2000,
        },
        isValidForCheckout: cartItems.length > 0 && issues.length === 0,
        issues,
        updatedAt: "2026-12-24T10:00:00.000Z",
      };
    };

    const deps: GenieToolCommerceDeps = {
      discoverRestaurants: vi.fn().mockImplementation(async (args) =>
        filterAndRankRestaurants(catalogByRest, args, {
          userId: userProfile.userId,
          city: userProfile.city,
          diet: userProfile.diet,
          allergens: userProfile.allergens,
        }),
      ),
      getRestaurantMenu: vi.fn(),
      addCartItem: vi
        .fn()
        .mockImplementation(
          async (_uid, input: { dishId: string; quantity: number; mode?: string }) => {
            const found = cartItems.find((i) => i.dishId === input.dishId);
            if (found) {
              found.quantity =
                input.mode === "set" ? input.quantity : found.quantity + input.quantity;
            } else {
              cartItems.push({
                id: `ci_${cartItems.length + 1}`,
                dishId: input.dishId,
                dishName: "Veg Hyderabadi Biryani",
                unitPrice: 220,
                quantity: input.quantity,
              });
            }
            cartVersion += 1;
            return toCartView();
          },
        ),
      removeCartItemByDishId: vi.fn().mockImplementation(async (_uid, dishId: string) => {
        cartItems = cartItems.filter((i) => i.dishId !== dishId);
        cartVersion += 1;
        return toCartView();
      }),
      viewCart: vi.fn().mockImplementation(async () => toCartView()),
      validateCartForCheckout: vi
        .fn()
        .mockImplementation(async (_uid, opts?: { requestedBudget?: number }) =>
          toCartView(opts?.requestedBudget),
        ),
      previewOrder: vi.fn(),
      placeOrder: vi.fn(),
      getOrderById: vi.fn().mockResolvedValue({
        id: "ord_mt_84",
        userId: userProfile.userId,
        confirmationId: "conf_mt_84",
        status: "PREPARING",
        isCancellable: false,
        restaurant: { id: "R010", name: "Spice House 10", city: "Hyderabad" },
        subtotal: 220,
        deliveryFee: 30,
        taxAmount: 11,
        total: 261,
        estimatedMinutes: 25,
        deliveryAddress: "Banjara Hills, Hyderabad",
        placedAt: "2026-12-24T10:00:00.000Z",
        cancelledAt: null,
        cancelReason: null,
        items: [],
        statusEvents: [
          {
            id: "e1",
            status: "PLACED",
            timestamp: "2026-12-24T10:00:00.000Z",
            source: "checkout",
            note: "Placed",
          },
          {
            id: "e2",
            status: "ACCEPTED",
            timestamp: "2026-12-24T10:00:15.000Z",
            source: "simulator",
            note: "Accepted",
          },
          {
            id: "e3",
            status: "PREPARING",
            timestamp: "2026-12-24T10:00:35.000Z",
            source: "simulator",
            note: "Preparing",
          },
        ],
      }),
      cancelOrder: vi.fn(),
    };

    return { deps, toCartView };
  }

  it('Example 1 & 2: "Make it two" updates focused dish quantity & "Remove the starter" removes the starter dish', async () => {
    const { deps } = buildStatefulDeps();

    // Seed working state representing an active cart with 1 starter + 1 biryani
    const stateAfterAdd: GenieConversationState = {
      ...createInitialConversationState("conv_mt_1"),
      turnCount: 1,
      activeRestaurantId: "R010",
      activeRestaurantName: "Spice House 10",
      lastFocusedDishId: "D_MAIN",
      lastFocusedDishName: "Veg Hyderabadi Biryani",
      activeCartItems: [
        {
          dishId: "D_STARTER",
          dishName: "Crispy Paneer Tikka Starter",
          category: "Starters & Snacks",
          quantity: 1,
          unitPrice: 180,
        },
        {
          dishId: "D_MAIN",
          dishName: "Veg Hyderabadi Biryani",
          category: "Biryanis & Rice",
          quantity: 1,
          unitPrice: 220,
        },
      ],
    };

    // Turn 2: "Make it two" -> updates focused dish D_MAIN to quantity 2
    const tMakeTwo = await runGenieTurn({
      userId: userProfile.userId,
      message: "Make it two",
      profile: userProfile,
      conversationId: "conv_mt_1",
      conversationState: stateAfterAdd,
      deps,
    });
    const res1 = MultiTurnResolutionSchema.parse(tMakeTwo.multiTurnResolution);
    expect(res1.followUpType).toBe("UPDATE_QUANTITY");
    expect(res1.resolvedTargetDishId).toBe("D_MAIN");
    expect(res1.resolvedQuantity).toBe(2);
    expect(deps.addCartItem).toHaveBeenCalledWith(
      userProfile.userId,
      expect.objectContaining({ dishId: "D_MAIN", quantity: 2, mode: "set" }),
      undefined,
    );

    const state2 = GenieConversationStateSchema.parse(tMakeTwo.conversationState);

    // Turn 3: "Remove the starter" -> removes D_STARTER (NOT D_MAIN!)
    const tRemoveStarter = await runGenieTurn({
      userId: userProfile.userId,
      message: "Remove the starter",
      profile: userProfile,
      conversationId: "conv_mt_1",
      conversationState: state2,
      deps,
    });
    const res2 = MultiTurnResolutionSchema.parse(tRemoveStarter.multiTurnResolution);
    expect(res2.followUpType).toBe("REMOVE_CATEGORY_OR_DISH");
    expect(res2.resolvedTargetDishId).toBe("D_STARTER");
    expect(deps.removeCartItemByDishId).toHaveBeenCalledWith(userProfile.userId, "D_STARTER");
    expect(tRemoveStarter.assistantMessage).toContain("Crispy Paneer Tikka Starter");
  });

  it('Example 3, 4 & 5: "Replace paneer", "Something less spicy" & "Find another restaurant" against real 3,000-dish dataset', async () => {
    const { deps } = buildStatefulDeps();

    // Turn 1: Spicy paneer order in Hyderabad
    const turn1 = await runGenieTurn({
      userId: userProfile.userId,
      message: "Find spicy paneer food in Hyderabad",
      profile: userProfile,
      conversationId: "conv_mt_2",
      deps,
    });
    expect(turn1.recommendations.length).toBeGreaterThan(0);
    const firstRestId = turn1.recommendations[0]!.restaurantId;
    const state1 = GenieConversationStateSchema.parse(turn1.conversationState);
    expect(state1.activeRestaurantId).toBe(firstRestId);

    // Example 3: "Replace paneer" -> searches non-paneer replacements
    const turnReplace = await runGenieTurn({
      userId: userProfile.userId,
      message: "Replace paneer",
      profile: userProfile,
      conversationId: "conv_mt_2",
      conversationState: state1,
      deps,
    });
    const repRes = MultiTurnResolutionSchema.parse(turnReplace.multiTurnResolution);
    expect(repRes.followUpType).toBe("REPLACE_DISH");
    expect(repRes.excludedDishKeywords).toContain("paneer");
    expect(turnReplace.recommendations.length).toBeGreaterThan(0);
    for (const rec of turnReplace.recommendations) {
      expect(rec.dishName.toLowerCase()).not.toContain("paneer");
    }

    const state2 = GenieConversationStateSchema.parse(turnReplace.conversationState);

    // Example 4: "Something less spicy" -> enforces maxSpiceLevel <= 2 while keeping veg + peanut-free + Hyderabad
    const turnMild = await runGenieTurn({
      userId: userProfile.userId,
      message: "Something less spicy",
      profile: userProfile,
      conversationId: "conv_mt_2",
      conversationState: state2,
      deps,
    });
    const mildRes = MultiTurnResolutionSchema.parse(turnMild.multiTurnResolution);
    expect(mildRes.followUpType).toBe("ADJUST_SPICE");
    expect(turnMild.constraints.maxSpiceLevel).toBeLessThanOrEqual(2);
    expect(turnMild.recommendations.length).toBeGreaterThan(0);
    for (const rec of turnMild.recommendations) {
      expect(rec.spiceLevel).toBeLessThanOrEqual(2);
    }

    const state3 = GenieConversationStateSchema.parse(turnMild.conversationState);
    const prevActiveRest = state3.activeRestaurantId!;

    // Example 5: "Find another restaurant" -> excludes previous activeRestaurantId and returns a different restaurant!
    const turnAnother = await runGenieTurn({
      userId: userProfile.userId,
      message: "Find another restaurant",
      profile: userProfile,
      conversationId: "conv_mt_2",
      conversationState: state3,
      deps,
    });
    const anotherRes = MultiTurnResolutionSchema.parse(turnAnother.multiTurnResolution);
    expect(anotherRes.followUpType).toBe("CHANGE_RESTAURANT");
    expect(anotherRes.excludedRestaurantIds).toContain(prevActiveRest);
    expect(turnAnother.recommendations.length).toBeGreaterThan(0);
    for (const rec of turnAnother.recommendations) {
      expect(rec.restaurantId).not.toBe(prevActiveRest);
    }
  });

  it('Example 6 & 7: "Keep it under ₹300" revalidates active cart total & "Track my order" invokes tracking tool from memory', async () => {
    const { deps } = buildStatefulDeps();

    // Cart starts at ₹180 + ₹220 = ₹400 subtotal + ₹30 fee + ₹20 GST = ₹450 (> ₹300!)
    const stateWithCartAndOrder: GenieConversationState = {
      ...createInitialConversationState("conv_mt_3"),
      turnCount: 3,
      activeRestaurantId: "R010",
      activeRestaurantName: "Spice House 10",
      activeOrderId: "ord_mt_84",
      activeCartItems: [
        {
          dishId: "D_STARTER",
          dishName: "Crispy Paneer Tikka Starter",
          category: "Starters & Snacks",
          quantity: 1,
          unitPrice: 180,
        },
        {
          dishId: "D_MAIN",
          dishName: "Veg Hyderabadi Biryani",
          category: "Biryanis & Rice",
          quantity: 1,
          unitPrice: 220,
        },
      ],
    };

    // Example 6: "Keep it under ₹300" -> calls validateCartForCheckout(requestedBudget=300), flags overage & suggests cheaper alternatives
    const turnBudget = await runGenieTurn({
      userId: userProfile.userId,
      message: "Keep it under ₹300",
      profile: userProfile,
      conversationId: "conv_mt_3",
      conversationState: stateWithCartAndOrder,
      deps,
    });
    const budRes = MultiTurnResolutionSchema.parse(turnBudget.multiTurnResolution);
    expect(budRes.followUpType).toBe("REVALIDATE_BUDGET");
    expect(deps.validateCartForCheckout).toHaveBeenCalledWith(
      userProfile.userId,
      expect.objectContaining({ requestedBudget: 300 }),
    );
    expect(turnBudget.assistantMessage).toContain("₹450");
    expect(turnBudget.assistantMessage).toContain("exceeds ₹300");
    expect(turnBudget.recommendations.length).toBeGreaterThan(0);

    const stateAfterBudget = GenieConversationStateSchema.parse(turnBudget.conversationState);
    expect(stateAfterBudget.carriedConstraints.requestedBudgetInr).toBe(300);

    // Example 7: "Track my order" (NO orderId typed in message!) -> resolves activeOrderId from state and calls getOrderById!
    const turnTrack = await runGenieTurn({
      userId: userProfile.userId,
      message: "Track my order",
      profile: userProfile,
      conversationId: "conv_mt_3",
      conversationState: stateAfterBudget,
      deps,
    });
    const trackRes = MultiTurnResolutionSchema.parse(turnTrack.multiTurnResolution);
    expect(trackRes.followUpType).toBe("TRACK_ACTIVE_ORDER");
    expect(trackRes.resolvedOrderId).toBe("ord_mt_84");
    expect(deps.getOrderById).toHaveBeenCalledWith(userProfile.userId, "ord_mt_84");
    expect(turnTrack.assistantMessage).toContain("PREPARING");
    expect(turnTrack.assistantMessage).toContain("60%");
  });

  it("never relaxes carried allergens across multi-turn follow-ups", () => {
    const state: GenieConversationState = {
      ...createInitialConversationState("conv_safe"),
      turnCount: 1,
      carriedConstraints: {
        city: "Hyderabad",
        cuisine: "South Indian",
        requestedBudgetInr: 350,
        requestedAllergens: ["dairy"],
      },
    };
    const { mergedConstraints } = resolveMultiTurnContext({
      message: "Find another restaurant",
      currentConstraints: {
        city: "Hyderabad",
        profileDiet: "veg",
        requestedDiet: null,
        effectiveDiet: "veg",
        dietRelaxationBlocked: false,
        profileAllergens: ["peanut"],
        requestedAllergens: [],
        effectiveAllergens: ["peanut"],
        defaultBudgetInr: 500,
        requestedBudgetInr: null,
        maxDishSubtotalForBudgetInr: null,
        maxEtaMinutes: null,
        minRating: null,
        minSpiceLevel: null,
        maxSpiceLevel: null,
        spicePreference: null,
        cuisine: null,
        dishQuery: null,
        restaurantNameHint: null,
        quantity: null,
      },
      state,
    });

    // Both saved 'peanut' AND carried turn 'dairy' MUST stay enforced!
    expect(mergedConstraints.effectiveAllergens).toEqual(["dairy", "peanut"]);
    expect(mergedConstraints.requestedBudgetInr).toBe(350);
    expect(mergedConstraints.cuisine).toBe("South Indian");
  });
});
