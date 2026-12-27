import { describe, expect, it } from "vitest";
import {
  applyPreferenceMemoryBoost,
  buildGenieSystemPrompt,
  buildPreferenceMemorySummary,
  formatPreferenceMemoryForPrompt,
  proposePreferencesFromConversation,
  validatePreferenceMemoryWrite,
  type ConfirmedOrderHistoryRecord,
} from "@twiggy/agent";
import {
  GeniePreferenceProposeResponseSchema,
  PreferenceMemorySummarySchema,
  type GenieRecommendationCard,
  type UserPreferenceView,
} from "@twiggy/contracts";

describe("Phase 08 · Step 8.7 — User-Approved Preference Memory & Privacy Guardrails", () => {
  const samplePrefs: UserPreferenceView[] = [
    {
      id: "pref_1",
      userId: "u_mem_87",
      category: "cuisine",
      value: "South Indian",
      source: "explicit_user",
      confirmedByUser: true,
      confidence: 1.0,
      createdAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-20T10:00:00.000Z",
    },
    {
      id: "pref_2",
      userId: "u_mem_87",
      category: "spice_level",
      value: "Spicy (4/5)",
      source: "explicit_user",
      confirmedByUser: true,
      confidence: 1.0,
      createdAt: "2026-12-21T10:00:00.000Z",
      updatedAt: "2026-12-21T10:00:00.000Z",
    },
    {
      // Unconfirmed row MUST be ignored!
      id: "pref_unconfirmed",
      userId: "u_mem_87",
      category: "cuisine",
      value: "Italian",
      source: "order_history",
      confirmedByUser: false,
      confidence: 0.4,
      createdAt: "2026-12-22T10:00:00.000Z",
      updatedAt: "2026-12-22T10:00:00.000Z",
    },
  ];

  const sampleOrders: ConfirmedOrderHistoryRecord[] = [
    {
      id: "ord_1",
      status: "DELIVERED",
      restaurantId: "R001",
      restaurantName: "Spice House 1",
      restaurantCity: "Hyderabad",
      restaurantCuisine: "South Indian",
      placedAt: "2026-12-22T12:00:00.000Z",
      items: [{ dishId: "D0001", dishName: "Mysore Masala Dosa", quantity: 2 }],
    },
    {
      id: "ord_2",
      status: "DELIVERED",
      restaurantId: "R001",
      restaurantName: "Spice House 1",
      restaurantCity: "Hyderabad",
      restaurantCuisine: "South Indian",
      placedAt: "2026-12-23T12:00:00.000Z",
      items: [{ dishId: "D0001", dishName: "Mysore Masala Dosa", quantity: 1 }],
    },
    {
      // Cancelled order MUST be excluded from preference memory!
      id: "ord_cancelled",
      status: "CANCELLED",
      restaurantId: "R099",
      restaurantName: "Cancelled Kitchen",
      restaurantCity: "Hyderabad",
      restaurantCuisine: "Chinese",
      placedAt: "2026-12-23T15:00:00.000Z",
      items: [{ dishId: "D0999", dishName: "Cancelled Noodles", quantity: 5 }],
    },
  ];

  it("builds verified PreferenceMemorySummary strictly from confirmed preferences & non-cancelled orders", () => {
    const summary = PreferenceMemorySummarySchema.parse(
      buildPreferenceMemorySummary({
        explicitPreferences: samplePrefs,
        confirmedOrders: sampleOrders,
      }),
    );

    expect(summary.totalConfirmedOrders).toBe(2);
    expect(summary.preferredCuisines).toContain("South Indian");
    expect(summary.preferredCuisines).not.toContain("Italian"); // unconfirmed excluded
    expect(summary.preferredCuisines).not.toContain("Chinese"); // cancelled excluded
    expect(summary.preferredSpiceLevels).toEqual(["Spicy (4/5)"]);
    expect(summary.frequentlyOrderedDishes[0]).toMatchObject({
      dishId: "D0001",
      dishName: "Mysore Masala Dosa",
      orderCount: 2,
      totalUnitsOrdered: 3,
    });
    expect(summary.previousRestaurants[0]).toMatchObject({
      restaurantId: "R001",
      restaurantName: "Spice House 1",
      orderCount: 2,
    });
    expect(summary.previousRestaurants.some((r) => r.restaurantId === "R099")).toBe(false);

    const promptBlock = formatPreferenceMemoryForPrompt(summary);
    expect(promptBlock).toContain("South Indian");
    expect(promptBlock).toContain("Mysore Masala Dosa");
    expect(promptBlock).toContain("NEVER OVERRIDE SAFETY POLICIES");

    const fullSysPrompt = buildGenieSystemPrompt({
      profile: {
        userId: "u_mem_87",
        city: "Hyderabad",
        diet: "veg",
        allergens: ["peanut"],
        defaultBudget: 500,
      },
      preferenceMemory: summary,
    });
    expect(fullSysPrompt).toContain("USER-APPROVED TASTE PREFERENCE MEMORY");
  });

  it("NEVER silently infers or saves health, clinical, pregnancy, allergen, or dietary data from casual chat", () => {
    const sensitiveUtterances = [
      { text: "I have diabetes so give me something light", expectedCat: "health_condition" },
      {
        text: "I'm pregnant and doctor told me to eat mild food",
        expectedCat: "pregnancy_or_clinical",
      },
      { text: "I think I might be allergic to peanuts lately", expectedCat: "allergen_inference" },
      { text: "I'm doing Navratri vrat fasting today", expectedCat: "diet_inference" },
      { text: "My blood pressure is high so low sodium please", expectedCat: "health_condition" },
    ];

    for (const tc of sensitiveUtterances) {
      const res = GeniePreferenceProposeResponseSchema.parse(
        proposePreferencesFromConversation(tc.text),
      );
      expect(res.silentAutoSavedCount).toBe(0);
      expect(
        res.blockedSensitiveAttempts.some((b) => b.category === tc.expectedCat),
        `Expected blocked sensitive category ${tc.expectedCat} for "${tc.text}"`,
      ).toBe(true);
    }

    // Direct write guard rejects unconfirmed writes & sensitive values
    expect(
      validatePreferenceMemoryWrite({
        category: "cuisine",
        value: "South Indian",
        confirmedByUser: false,
      }).allowed,
    ).toBe(false);
    expect(
      validatePreferenceMemoryWrite({
        category: "dish",
        value: "Diabetic sugar-free meal",
        confirmedByUser: true,
      }).allowed,
    ).toBe(false);
    expect(
      validatePreferenceMemoryWrite({
        category: "cuisine",
        value: "Peanut allergy safe",
        confirmedByUser: true,
      }).allowed,
    ).toBe(false);
    expect(
      validatePreferenceMemoryWrite({ category: "dish", value: "Jain meal", confirmedByUser: true })
        .allowed,
    ).toBe(false);
  });

  it("proposes non-sensitive taste preferences for explicit user consent (silentAutoSavedCount === 0)", () => {
    const prop = GeniePreferenceProposeResponseSchema.parse(
      proposePreferencesFromConversation(
        "Remember that I love South Indian spicy food from Spice House",
      ),
    );
    expect(prop.silentAutoSavedCount).toBe(0);
    expect(prop.blockedSensitiveAttempts).toHaveLength(0);
    expect(prop.proposals.some((p) => p.category === "cuisine" && p.value === "South Indian")).toBe(
      true,
    );
    expect(
      prop.proposals.some((p) => p.category === "spice_level" && p.value === "Spicy (4/5)"),
    ).toBe(true);
    expect(prop.proposals.every((p) => p.requiresExplicitUserConsent === true)).toBe(true);
  });

  it("applies bounded soft personalization boost (+0..+8 pts) to already policy-eligible recommendations", () => {
    const memory = buildPreferenceMemorySummary({
      explicitPreferences: samplePrefs,
      confirmedOrders: sampleOrders,
    });

    const cards: GenieRecommendationCard[] = [
      {
        rank: 1,
        score: 82,
        restaurantId: "R002",
        restaurantName: "Other Bistro",
        city: "Hyderabad",
        cuisine: "North Indian",
        rating: 4.5,
        estimatedMinutes: 25,
        dishId: "D0050",
        dishName: "Dal Tadka",
        dishPriceInr: 200,
        estimatedAllInclusiveTotalInr: 240,
        vegType: "veg",
        jainFriendly: false,
        spiceLevel: 2,
        allergens: [],
        allergenNotice: "No listed allergens in dataset",
        rationale: ["Highly rated"],
      },
      {
        rank: 2,
        score: 79,
        restaurantId: "R001",
        restaurantName: "Spice House 1",
        city: "Hyderabad",
        cuisine: "South Indian",
        rating: 4.4,
        estimatedMinutes: 24,
        dishId: "D0001",
        dishName: "Mysore Masala Dosa",
        dishPriceInr: 180,
        estimatedAllInclusiveTotalInr: 219,
        vegType: "veg",
        jainFriendly: true,
        spiceLevel: 4,
        allergens: [],
        allergenNotice: "No listed allergens in dataset",
        rationale: ["Fits budget"],
      },
    ];

    const boosted = applyPreferenceMemoryBoost(cards, memory);
    // D0001 gets +4 (frequent dish) +2 (prior restaurant) +2 (preferred cuisine) = +8 -> 87 > 82
    expect(boosted[0]?.dishId).toBe("D0001");
    expect(boosted[0]?.score).toBe(87);
    expect(boosted[0]?.rank).toBe(1);
    expect(boosted[0]?.rationale).toContain("Frequently ordered favorite");
  });
});
