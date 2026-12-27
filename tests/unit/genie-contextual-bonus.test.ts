import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildContextualSuggestionsFromCandidates,
  detectTimeOfDaySlot,
  resolveDefaultWeatherForCity,
  type ContextualDishCandidate,
} from "@twiggy/commerce";
import {
  GENIE_INTERACTION_STATES,
  resolveGenieInteractionState,
} from "../../apps/web/src/components/genie/interactionStateMachine";

describe("Chat 3 — Flagship Genie 12-State Machine & Weather/Time-of-Day Contextual Bonus", () => {
  const sampleCandidates: ContextualDishCandidate[] = [
    {
      dishId: "D_PAV",
      dishName: "Pav Bhaji",
      restaurantId: "R001",
      restaurantName: "Mumbai Chaat Co",
      city: "Mumbai",
      cuisine: "Street Food",
      price: 150,
      rating: 4.7,
      prepMinutes: 12,
      restaurantLat: 19.08,
      restaurantLng: 72.88,
      restaurantIsOpen: true,
      available: true,
      vegType: "veg",
      jainFriendly: false,
      spiceLevel: 3,
      allergens: ["dairy", "gluten"],
      allergenNotice: "Listed allergens: dairy, gluten",
    },
    {
      dishId: "D_SALAD",
      dishName: "Quinoa Salad",
      restaurantId: "R002",
      restaurantName: "Green Bowl Mumbai",
      city: "Mumbai",
      cuisine: "Healthy",
      price: 210,
      rating: 4.8,
      prepMinutes: 10,
      restaurantLat: 19.075,
      restaurantLng: 72.875,
      restaurantIsOpen: true,
      available: true,
      vegType: "veg",
      jainFriendly: true,
      spiceLevel: 1,
      allergens: [],
      allergenNotice: "No listed allergens in dataset",
    },
    {
      dishId: "D_PEANUT_TRAP",
      dishName: "Peanut Chikki",
      restaurantId: "R003",
      restaurantName: "Sweet House Mumbai",
      city: "Mumbai",
      cuisine: "Desserts",
      price: 100,
      rating: 4.9,
      prepMinutes: 5,
      restaurantLat: 19.076,
      restaurantLng: 72.877,
      restaurantIsOpen: true,
      available: true,
      vegType: "veg",
      jainFriendly: true,
      spiceLevel: 0,
      allergens: ["peanut"],
      allergenNotice: "Listed allergens: peanut",
    },
    {
      dishId: "D_NONVEG_TRAP",
      dishName: "Butter Chicken",
      restaurantId: "R004",
      restaurantName: "Tandoor Mumbai",
      city: "Mumbai",
      cuisine: "North Indian",
      price: 280,
      rating: 4.9,
      prepMinutes: 18,
      restaurantLat: 19.076,
      restaurantLng: 72.877,
      restaurantIsOpen: true,
      available: true,
      vegType: "nonveg",
      jainFriendly: false,
      spiceLevel: 3,
      allergens: ["dairy"],
      allergenNotice: "Listed allergens: dairy",
    },
    {
      dishId: "D_CLOSED_TRAP",
      dishName: "Vada Pav",
      restaurantId: "R005",
      restaurantName: "Closed Kitchen",
      city: "Mumbai",
      cuisine: "Street Food",
      price: 80,
      rating: 4.9,
      prepMinutes: 8,
      restaurantLat: 19.076,
      restaurantLng: 72.877,
      restaurantIsOpen: false,
      available: true,
      vegType: "veg",
      jainFriendly: false,
      spiceLevel: 3,
      allergens: ["gluten"],
      allergenNotice: "Listed allergens: gluten",
    },
  ];

  it("maps clock hours cleanly to all 5 time-of-day slots and resolves city default weather", () => {
    expect(detectTimeOfDaySlot(8)).toBe("breakfast");
    expect(detectTimeOfDaySlot(13)).toBe("lunch");
    expect(detectTimeOfDaySlot(17)).toBe("evening_snack");
    expect(detectTimeOfDaySlot(20)).toBe("dinner");
    expect(detectTimeOfDaySlot(1)).toBe("late_night");
    expect(resolveDefaultWeatherForCity("Mumbai")).toBe("rainy");
    expect(resolveDefaultWeatherForCity("Hyderabad")).toBe("hot");
  });

  it("ranks rainy evening street-food higher while strictly enforcing veg, Jain, allergen & open-only guardrails", () => {
    const rainyVeg = buildContextualSuggestionsFromCandidates({
      candidates: sampleCandidates,
      city: "Mumbai",
      weather: "rainy",
      timeOfDay: "evening_snack",
      diet: "veg",
      excludedAllergens: ["peanut"],
      maxBudget: 300,
      limit: 6,
    });

    // Pav Bhaji beats Quinoa Salad on rainy evening; nonveg, peanut, and closed kitchen MUST be excluded!
    expect(rainyVeg.suggestions[0]?.dishId).toBe("D_PAV");
    expect(rainyVeg.suggestions.some((s) => s.dishId === "D_PEANUT_TRAP")).toBe(false);
    expect(rainyVeg.suggestions.some((s) => s.dishId === "D_NONVEG_TRAP")).toBe(false);
    expect(rainyVeg.suggestions.some((s) => s.dishId === "D_CLOSED_TRAP")).toBe(false);

    // Hot lunch for Jain user -> strictly returns Jain-friendly Quinoa Salad only!
    const hotJain = buildContextualSuggestionsFromCandidates({
      candidates: sampleCandidates,
      city: "Mumbai",
      weather: "hot",
      timeOfDay: "lunch",
      diet: "jain",
      excludedAllergens: ["peanut"],
      maxBudget: 300,
      limit: 6,
    });
    expect(hotJain.suggestions).toHaveLength(1);
    expect(hotJain.suggestions[0]?.dishId).toBe("D_SALAD");
  });

  it("defines all 12 explicit Genie interaction states and resolves live transitions deterministically", () => {
    expect(GENIE_INTERACTION_STATES).toHaveLength(12);

    const welcome = resolveGenieInteractionState({
      messages: [],
      sending: false,
      addingDishId: null,
      previewLoading: false,
      placingOrder: false,
      cart: null,
      activePreview: null,
      recentOrders: [],
    });
    expect(welcome.state).toBe("WELCOME");

    const cartUpd = resolveGenieInteractionState({
      messages: [],
      sending: false,
      addingDishId: "D0001",
      previewLoading: false,
      placingOrder: false,
      cart: null,
      activePreview: null,
      recentOrders: [],
    });
    expect(cartUpd.state).toBe("CART_UPDATING");

    const stripSrc = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/genie/GenieRecommendationStrip.tsx"),
      "utf-8",
    );
    expect(stripSrc).toContain("Ask for new proposals");
    expect(stripSrc).toContain("<TwiggyImage");
  });
});
