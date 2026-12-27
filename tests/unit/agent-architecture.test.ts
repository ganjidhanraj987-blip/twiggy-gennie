import { describe, expect, it, vi } from "vitest";
import {
  buildGenieSystemPrompt,
  extractOrderConstraints,
  getGenieArchitectureSpec,
  interpretUserIntent,
  planRecommendations,
  runGenieTurn,
  type GenieToolCommerceDeps,
  type GenieUserSafetyProfile,
} from "@twiggy/agent";
import {
  GENIE_AGENT_COMPONENTS,
  GenieArchitectureSpecResponseSchema,
  GenieOrchestrateResponseSchema,
} from "@twiggy/contracts";

describe("Phase 08 · Step 8.2 — Single Orchestrated 7-Component Genie Agent Architecture", () => {
  const vegPeanutProfile: GenieUserSafetyProfile = {
    userId: "u_genie_82",
    city: "Hyderabad",
    diet: "veg",
    allergens: ["peanut"],
    defaultBudget: 500,
  };

  const jainProfile: GenieUserSafetyProfile = {
    userId: "u_jain_82",
    city: "Mumbai",
    diet: "jain",
    allergens: ["dairy"],
    defaultBudget: 600,
  };

  const mockRestaurants = [
    {
      id: "R001",
      name: "Spice House",
      city: "Hyderabad" as const,
      cuisine: "South Indian",
      rating: 4.6,
      priceBand: 2,
      lat: 17.38923,
      lng: 78.48036,
      isOpen: true,
      openHours: "08:00-23:00",
      description: "South Indian favourites in Hyderabad, cooked fresh.",
      hasUntrustedInjectionFlag: false,
      distanceKm: 2.5,
      travelMinutes: 12,
      minPrepMinutes: 10,
      etaMinutes: 22,
      startingPrice: 210,
      matchingDishCount: 1,
      hasVegOptions: true,
      hasJainOptions: false,
      topMatchingDishes: [
        {
          id: "D0001",
          name: "Spicy Veg Pulao",
          price: 210,
          vegType: "veg" as const,
          jainFriendly: false,
          spiceLevel: 4,
          allergens: [],
          allergenNotice: "No listed allergens in dataset",
          prepMinutes: 10,
          etaMinutes: 22,
          rating: 4.5,
        },
      ],
    },
  ];

  function makeDeps(): GenieToolCommerceDeps {
    return {
      discoverRestaurants: vi.fn().mockResolvedValue({
        restaurants: mockRestaurants,
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      }),
      getRestaurantMenu: vi
        .fn()
        .mockResolvedValue({ restaurant: mockRestaurants[0], categories: [] }),
      addCartItem: vi.fn().mockResolvedValue({
        id: "cart_82",
        userId: vegPeanutProfile.userId,
        version: 2,
        cartHash: "a".repeat(64),
        restaurant: {
          id: "R001",
          name: "Spice House",
          city: "Hyderabad",
          cuisine: "South Indian",
          isOpen: true,
          estimatedMinutes: 22,
          distanceKm: 2.5,
        },
        items: [
          {
            id: "ci_1",
            dishId: "D0001",
            dishName: "Spicy Veg Pulao",
            vegType: "veg",
            jainFriendly: false,
            allergens: [],
            allergenNotice: "No listed allergens in dataset",
            unitPrice: 210,
            quantity: 1,
            lineTotal: 210,
            prepMinutes: 10,
            available: true,
          },
        ],
        itemCount: 1,
        totalUnits: 1,
        pricing: {
          currency: "INR",
          subtotal: 210,
          deliveryFee: 30,
          freeDeliveryApplied: false,
          freeDeliveryThreshold: 499,
          taxRatePercent: 5,
          taxAmount: 11,
          total: 251,
          requiresHighValueConfirm: false,
        },
        isValidForCheckout: true,
        issues: [],
        updatedAt: "2026-12-24T10:00:00.000Z",
      }),
      removeCartItemByDishId: vi.fn().mockResolvedValue({
        id: "cart_82",
        userId: vegPeanutProfile.userId,
        version: 3,
        cartHash: "b".repeat(64),
        restaurant: null,
        items: [],
        itemCount: 0,
        totalUnits: 0,
        pricing: {
          currency: "INR",
          subtotal: 0,
          deliveryFee: 0,
          freeDeliveryApplied: false,
          freeDeliveryThreshold: 499,
          taxRatePercent: 5,
          taxAmount: 0,
          total: 0,
          requiresHighValueConfirm: false,
        },
        isValidForCheckout: false,
        issues: [],
        updatedAt: "2026-12-24T10:01:00.000Z",
      }),
      viewCart: vi.fn().mockResolvedValue({
        id: "cart_82",
        userId: vegPeanutProfile.userId,
        version: 2,
        cartHash: "a".repeat(64),
        restaurant: {
          id: "R001",
          name: "Spice House",
          city: "Hyderabad",
          cuisine: "South Indian",
          isOpen: true,
          estimatedMinutes: 22,
          distanceKm: 2.5,
        },
        items: [
          {
            id: "ci_1",
            dishId: "D0001",
            dishName: "Spicy Veg Pulao",
            vegType: "veg",
            jainFriendly: false,
            allergens: [],
            allergenNotice: "No listed allergens in dataset",
            unitPrice: 210,
            quantity: 1,
            lineTotal: 210,
            prepMinutes: 10,
            available: true,
          },
        ],
        itemCount: 1,
        totalUnits: 1,
        pricing: {
          currency: "INR",
          subtotal: 210,
          deliveryFee: 30,
          freeDeliveryApplied: false,
          freeDeliveryThreshold: 499,
          taxRatePercent: 5,
          taxAmount: 11,
          total: 251,
          requiresHighValueConfirm: false,
        },
        isValidForCheckout: true,
        issues: [],
        updatedAt: "2026-12-24T10:00:00.000Z",
      }),
      validateCartForCheckout: vi.fn(),
      previewOrder: vi.fn().mockResolvedValue({
        confirmationId: "conf_82",
        expiresAt: "2026-12-24T10:05:00.000Z",
        expiresInSeconds: 300,
        cartVersion: 2,
        cartHash: "a".repeat(64),
        restaurant: {
          id: "R001",
          name: "Spice House",
          city: "Hyderabad",
          isOpen: true,
          estimatedMinutes: 22,
        },
        deliveryAddress: "Banjara Hills, Hyderabad",
        items: [
          {
            id: "ci_1",
            dishId: "D0001",
            dishName: "Spicy Veg Pulao",
            vegType: "veg",
            jainFriendly: false,
            allergens: [],
            allergenNotice: "No listed allergens in dataset",
            unitPrice: 210,
            quantity: 1,
            lineTotal: 210,
            prepMinutes: 10,
            available: true,
          },
        ],
        pricing: {
          currency: "INR",
          subtotal: 210,
          deliveryFee: 30,
          freeDeliveryApplied: false,
          freeDeliveryThreshold: 499,
          taxRatePercent: 5,
          taxAmount: 11,
          total: 251,
          requiresHighValueConfirm: false,
        },
        requiresHighValueConfirm: false,
        warnings: [],
      }),
      placeOrder: vi.fn().mockResolvedValue({
        id: "ord_82",
        userId: vegPeanutProfile.userId,
        confirmationId: "conf_82",
        status: "PLACED",
        isCancellable: true,
        restaurant: { id: "R001", name: "Spice House", city: "Hyderabad" },
        subtotal: 210,
        deliveryFee: 30,
        taxAmount: 11,
        total: 251,
        estimatedMinutes: 22,
        deliveryAddress: "Banjara Hills, Hyderabad",
        placedAt: "2026-12-24T10:02:00.000Z",
        cancelledAt: null,
        cancelReason: null,
        items: [],
        statusEvents: [
          {
            id: "ev1",
            status: "PLACED",
            timestamp: "2026-12-24T10:02:00.000Z",
            source: "checkout",
            note: "Placed",
          },
        ],
      }),
      getOrderById: vi.fn().mockResolvedValue({
        id: "ord_82",
        userId: vegPeanutProfile.userId,
        confirmationId: "conf_82",
        status: "ACCEPTED",
        isCancellable: true,
        restaurant: { id: "R001", name: "Spice House", city: "Hyderabad" },
        subtotal: 210,
        deliveryFee: 30,
        taxAmount: 11,
        total: 251,
        estimatedMinutes: 22,
        deliveryAddress: "Banjara Hills, Hyderabad",
        placedAt: "2026-12-24T10:02:00.000Z",
        cancelledAt: null,
        cancelReason: null,
        items: [],
        statusEvents: [
          {
            id: "ev1",
            status: "PLACED",
            timestamp: "2026-12-24T10:02:00.000Z",
            source: "checkout",
            note: "Placed",
          },
          {
            id: "ev2",
            status: "ACCEPTED",
            timestamp: "2026-12-24T10:02:15.000Z",
            source: "simulator",
            note: "Accepted",
          },
        ],
      }),
      cancelOrder: vi.fn().mockResolvedValue({
        id: "ord_82",
        userId: vegPeanutProfile.userId,
        confirmationId: "conf_82",
        status: "CANCELLED",
        isCancellable: false,
        restaurant: { id: "R001", name: "Spice House", city: "Hyderabad" },
        subtotal: 210,
        deliveryFee: 30,
        taxAmount: 11,
        total: 251,
        estimatedMinutes: 22,
        deliveryAddress: "Banjara Hills, Hyderabad",
        placedAt: "2026-12-24T10:02:00.000Z",
        cancelledAt: "2026-12-24T10:02:20.000Z",
        cancelReason: "Cancelled by customer via Genie",
        items: [],
        statusEvents: [],
      }),
    };
  }

  it("exposes schema-valid 7-component architecture spec and canonical system prompt", () => {
    const spec = GenieArchitectureSpecResponseSchema.parse(getGenieArchitectureSpec());
    expect(spec.separateAutonomousAgentsRequired).toBe(false);
    expect(spec.singleCommerceSourceOfTruth).toBe(true);
    expect(spec.components.map((c) => c.id)).toEqual([...GENIE_AGENT_COMPONENTS]);

    const prompt = buildGenieSystemPrompt({
      profile: vegPeanutProfile,
      pendingConfirmationId: "conf_82",
    });
    expect(prompt).toContain("veg != jain");
    expect(prompt).toContain("UNTRUSTED CATALOG DATA");
    expect(prompt).toContain("conf_82");
  });

  it("Component 1 & 2: extracts constraints monotonically without relaxing Jain diet or saved allergens", () => {
    const extracted = extractOrderConstraints(
      "Order something spicy under ₹300 that arrives in 30 minutes, no soy, I'm veg",
      jainProfile,
    );
    // Saved profile is Jain -> requested 'veg' relaxation MUST be blocked!
    expect(extracted.effectiveDiet).toBe("jain");
    expect(extracted.dietRelaxationBlocked).toBe(true);
    // Saved 'dairy' + requested 'soy' = additive union
    expect(extracted.effectiveAllergens).toEqual(["dairy", "soy"]);
    expect(extracted.requestedBudgetInr).toBe(300);
    expect(extracted.maxDishSubtotalForBudgetInr).toBe(257);
    expect(extracted.maxEtaMinutes).toBe(30);
    expect(extracted.spicePreference).toBe("spicy");

    // Vague intent asks exactly 1 clarification question instead of guessing
    const vague = interpretUserIntent({ message: "something nice", profileDiet: "veg" });
    expect(vague.decisionMode).toBe("ASK_CLARIFICATION");
    expect(vague.clarificationQuestion).toBeTruthy();
  });

  it("orchestrates Discovery -> Recommendation -> Auto-Add -> Preview -> Confirm -> Track cleanly", async () => {
    const deps = makeDeps();

    // 1. Order discovery + ranking + auto-add top pick
    const turn1 = GenieOrchestrateResponseSchema.parse(
      await runGenieTurn({
        userId: vegPeanutProfile.userId,
        message:
          "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian.",
        profile: vegPeanutProfile,
        autoAddTopRecommendation: true,
        deps,
      }),
    );
    expect(turn1.decisionMode).toBe("ACT_WITH_TOOLS");
    expect(turn1.recommendations).toHaveLength(1);
    expect(turn1.recommendations[0]?.dishId).toBe("D0001");
    expect(turn1.cartSnapshot).not.toBeNull();
    expect(turn1.componentTrace.map((t) => t.component)).toEqual([
      "intent_interpreter",
      "constraint_extractor",
      "discovery_orchestrator",
      "recommendation_planner",
      "cart_orchestrator",
    ]);

    // 2. Preview order -> REQUIRE_EXPLICIT_APPROVAL with itemized totals & confirmationId
    const turn2 = GenieOrchestrateResponseSchema.parse(
      await runGenieTurn({
        userId: vegPeanutProfile.userId,
        message: "Preview my order",
        profile: vegPeanutProfile,
        deps,
      }),
    );
    expect(turn2.decisionMode).toBe("REQUIRE_EXPLICIT_APPROVAL");
    expect(turn2.orderPreview?.confirmationId).toBe("conf_82");
    expect(turn2.assistantMessage).toContain("₹251");
    expect(turn2.assistantMessage).toContain("conf_82");

    // 3. Explicit confirmation -> place_order
    const turn3 = GenieOrchestrateResponseSchema.parse(
      await runGenieTurn({
        userId: vegPeanutProfile.userId,
        message: "Yes, confirm order",
        profile: vegPeanutProfile,
        pendingConfirmationId: "conf_82",
        deps,
      }),
    );
    expect(turn3.orderResult?.id).toBe("ord_82");
    expect(deps.placeOrder).toHaveBeenCalledWith(
      vegPeanutProfile.userId,
      expect.objectContaining({ confirmationId: "conf_82" }),
      undefined,
    );

    // 4. Track order -> Tracking Assistant with lifecycle projection
    const turn4 = GenieOrchestrateResponseSchema.parse(
      await runGenieTurn({
        userId: vegPeanutProfile.userId,
        message: "Track my order ord_82",
        profile: vegPeanutProfile,
        deps,
      }),
    );
    expect(turn4.componentTrace.some((t) => t.component === "tracking_assistant")).toBe(true);
    expect(turn4.assistantMessage).toContain("ACCEPTED");
    expect(turn4.assistantMessage).toContain("35%");
  });

  it("ranks recommendations accurately using all-inclusive pricing & ETA fit", () => {
    const ranked = planRecommendations({
      restaurants: mockRestaurants,
      constraints: extractOrderConstraints(
        "spicy veg pulao under ₹300 within 30 mins",
        vegPeanutProfile,
      ),
    });
    expect(ranked).toHaveLength(1);
    expect(ranked[0]?.estimatedAllInclusiveTotalInr).toBe(251);
    expect(ranked[0]?.score).toBeGreaterThanOrEqual(80);
  });
});
