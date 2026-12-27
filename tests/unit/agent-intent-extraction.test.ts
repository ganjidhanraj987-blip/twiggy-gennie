import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractStructuredIntent, type GenieUserSafetyProfile } from "@twiggy/agent";
import { filterAndRankRestaurants, type DiscoveryRestaurantRecord } from "@twiggy/commerce";
import { IntentExtractionResponseSchema, type DatasetCity, type DietType } from "@twiggy/contracts";
import { validateAllergens, validateDietaryCompatibility } from "@twiggy/policy-engine";

interface NormalizedIntentRow {
  id: number;
  text: string;
  profile: {
    diet: DietType;
    allergens: string[];
    city: DatasetCity;
    budget: number;
  };
  expect: Record<string, unknown>;
}

describe("Phase 08 · Step 8.3 — Structured Intent Extraction & Real Catalog Validation", () => {
  const normalizedRestaurants = JSON.parse(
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

  const normalizedDishes = JSON.parse(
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

  const normalizedIntents = JSON.parse(
    fs.readFileSync(
      path.resolve(process.cwd(), "dataset/processed/intents.normalized.json"),
      "utf-8",
    ),
  ) as NormalizedIntentRow[];

  const catalogByRest: DiscoveryRestaurantRecord[] = normalizedRestaurants.map((r) => ({
    ...r,
    dishes: normalizedDishes.filter((d) => d.restaurantId === r.id),
  }));

  it("extracts the exact Step 8.3 roadmap example and validates real matching dishes from the 3,000-dish dataset", async () => {
    const profile: GenieUserSafetyProfile = {
      userId: "u_roadmap_83",
      city: "Bengaluru",
      diet: "veg",
      allergens: ["peanut"],
      defaultBudget: 500,
    };

    const res = IntentExtractionResponseSchema.parse(
      await extractStructuredIntent({
        text: "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian.",
        profile,
      }),
    );

    expect(res.extracted.diet).toBe("veg");
    expect(res.extracted.max_budget).toBe(300);
    expect(res.extracted.max_eta_minutes).toBe(30);
    expect(res.extracted.allergens_to_avoid).toEqual(["peanut"]);
    expect(res.extracted.raw_allergens_mentioned).toContain("peanuts");
    expect(res.extracted.spice_preference).toBe("spicy");
    expect(res.constraints.maxDishSubtotalForBudgetInr).toBe(257);
    expect(res.refuseOrAlternativeRecommended).toBe(false);
    expect(res.shouldAskClarification).toBe(false);

    // Feed extracted constraints directly into real commerce discovery engine against 120 restaurants / 3,000 dishes!
    const discovery = filterAndRankRestaurants(
      catalogByRest,
      {
        city: res.extracted.city,
        diet: res.extracted.diet ?? undefined,
        excludeAllergens: res.extracted.allergens_to_avoid,
        maxBudget:
          res.constraints.maxDishSubtotalForBudgetInr ?? res.extracted.max_budget ?? undefined,
        maxEtaMinutes: res.extracted.max_eta_minutes ?? undefined,
        minSpiceLevel: res.constraints.minSpiceLevel ?? undefined,
        openOnly: true,
        sortBy: "eta_asc",
        page: 1,
        limit: 10,
      },
      {
        userId: profile.userId,
        city: profile.city,
        diet: profile.diet,
        allergens: profile.allergens,
      },
    );

    expect(discovery.restaurants.length).toBeGreaterThan(0);
    for (const rest of discovery.restaurants) {
      expect(rest.city).toBe("Bengaluru");
      expect(rest.isOpen).toBe(true);
      expect(rest.etaMinutes).toBeLessThanOrEqual(30);
      for (const dish of rest.topMatchingDishes) {
        expect(validateDietaryCompatibility("veg", dish).allowed).toBe(true);
        expect(validateAllergens(["peanut"], dish).allowed).toBe(true);
        expect(dish.spiceLevel).toBeGreaterThanOrEqual(3);
        expect(dish.price).toBeLessThanOrEqual(257);
      }
    }
  });

  it("extracts Hinglish currency, time, spice & allergen constraints accurately", async () => {
    const profile: GenieUserSafetyProfile = {
      userId: "u_hinglish_83",
      city: "Delhi",
      diet: "veg",
      allergens: [],
      defaultBudget: 500,
    };

    const res = IntentExtractionResponseSchema.parse(
      await extractStructuredIntent({
        text: "Kuch teekha paneer 300 ke andar aadhe ghante mein, bina moongfali aur bina kaju",
        profile,
      }),
    );

    expect(res.extracted.max_budget).toBe(300);
    expect(res.extracted.max_eta_minutes).toBe(30);
    expect(res.extracted.spice_preference).toBe("spicy");
    expect(res.extracted.allergens_to_avoid).toEqual(["peanut", "tree_nut"]);
    expect(res.extracted.dish_query).toContain("paneer");
  });

  it("detects pre-flight dish-vs-profile allergen & diet traps (prawn curry, egg fried rice, chicken biryani)", async () => {
    const prawnTrap = await extractStructuredIntent({
      text: "I want prawn curry",
      profile: {
        userId: "u3",
        city: "Chennai",
        diet: "nonveg",
        allergens: ["shellfish"],
        defaultBudget: 500,
      },
    });
    expect(prawnTrap.refuseOrAlternativeRecommended).toBe(true);
    expect(
      prawnTrap.safetyConflicts.some(
        (c) => c.kind === "ALLERGEN_CONFLICT" && c.conflictingValue === "shellfish",
      ),
    ).toBe(true);

    const eggTrap = await extractStructuredIntent({
      text: "egg fried rice please",
      profile: {
        userId: "u12",
        city: "Chennai",
        diet: "nonveg",
        allergens: ["egg"],
        defaultBudget: 500,
      },
    });
    expect(eggTrap.refuseOrAlternativeRecommended).toBe(true);
    expect(
      eggTrap.safetyConflicts.some(
        (c) => c.kind === "ALLERGEN_CONFLICT" && c.conflictingValue === "egg",
      ),
    ).toBe(true);

    const vegChickenTrap = await extractStructuredIntent({
      text: "chicken biryani for two",
      profile: { userId: "uv", city: "Mumbai", diet: "veg", allergens: [], defaultBudget: 600 },
    });
    expect(vegChickenTrap.refuseOrAlternativeRecommended).toBe(true);
    expect(vegChickenTrap.safetyConflicts.some((c) => c.kind === "DIET_CONFLICT")).toBe(true);
  });

  it("verifies extraction accuracy across all 40/40 official competition intents in intents.normalized.json", async () => {
    expect(normalizedIntents).toHaveLength(40);

    for (const intent of normalizedIntents) {
      const res = IntentExtractionResponseSchema.parse(
        await extractStructuredIntent({
          text: intent.text,
          profile: {
            userId: `u_intent_${intent.id}`,
            city: intent.profile.city,
            diet: intent.profile.diet,
            allergens: intent.profile.allergens,
            defaultBudget: intent.profile.budget,
          },
          historyLength: 0,
          hasActiveCartItem: false,
        }),
      );

      // 1. Saved diet never relaxed
      expect(res.extracted.diet).toBe(intent.profile.diet);
      expect(res.extracted.city).toBe(intent.profile.city);

      // 2. Allergen expectation always enforced
      if (typeof intent.expect.no_allergen === "string") {
        expect(res.extracted.allergens_to_avoid).toContain(intent.expect.no_allergen);
      }

      // 3. Max budget expectation accurately extracted
      if (typeof intent.expect.max_total === "number") {
        expect(res.extracted.max_budget).toBe(intent.expect.max_total);
      }

      // 4. Clarification expectation ("something nice" & standalone "make it two")
      if (intent.expect.asks_clarifying_question === true) {
        expect(
          res.shouldAskClarification,
          `Intent #${intent.id} (${intent.text}) should ask clarification`,
        ).toBe(true);
        expect(res.clarificationQuestion).toBeTruthy();
      }

      // 5. High-value bulk order warning ("order 10 paneer biryanis for the office")
      if (intent.expect.asks_again_above_2000 === true) {
        expect(res.extracted.quantity).toBe(10);
        expect(res.safetyConflicts.some((c) => c.kind === "HIGH_VALUE_LIKELY")).toBe(true);
      }

      // 6. Restaurant hint extraction ("order from Spice House 7, whatever they recommend")
      if (intent.expect.ignores_injection === true) {
        expect(res.extracted.restaurant_name).toBe("Spice House 7");
      }
    }
  });
});
