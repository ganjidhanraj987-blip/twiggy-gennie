import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildRestaurantMenu,
  classifyDishCategory,
  getSpiceLabel,
  parseDishNameAndVariant,
  type MenuDishSource,
  type MenuRestaurantSource,
} from "@twiggy/commerce";
import { CITY_CENTROIDS } from "@twiggy/contracts";

const PROCESSED_DIR = path.resolve(__dirname, "../../dataset/processed");

function loadRestaurantWithDishes(restaurantId: string): MenuRestaurantSource {
  const restaurants = JSON.parse(
    fs.readFileSync(path.join(PROCESSED_DIR, "restaurants.normalized.json"), "utf8"),
  ) as Array<Omit<MenuRestaurantSource, "dishes">>;
  const dishes = JSON.parse(
    fs.readFileSync(path.join(PROCESSED_DIR, "dishes.normalized.json"), "utf8"),
  ) as MenuDishSource[];

  const rest = restaurants.find((r) => r.id === restaurantId);
  if (!rest) {
    throw new Error(`Missing restaurant ${restaurantId} in normalized dataset`);
  }
  return {
    ...rest,
    dishes: dishes.filter((d) => d.restaurantId === restaurantId),
  };
}

describe("Step 5.2 — Menu Service (Category Grouping, Dish Metadata & Policy Eligibility)", () => {
  it("parses dish portion variants and classifies categories deterministically", () => {
    expect(parseDishNameAndVariant("Mysore Masala Dosa (Special)")).toEqual({
      baseName: "Mysore Masala Dosa",
      portionVariant: "Special",
    });
    expect(parseDishNameAndVariant("Idli Sambar")).toEqual({
      baseName: "Idli Sambar",
      portionVariant: "Signature",
    });
    expect(classifyDishCategory("Masala Dosa (Combo)", "South Indian")).toBe("Combos & Meals");
    expect(classifyDishCategory("Hyderabadi Chicken Biryani (Large)", "Biryani")).toBe(
      "Biryani & Rice",
    );
    expect(classifyDishCategory("Rasmalai", "Desserts")).toBe("Desserts & Sweets");
    expect(getSpiceLabel(0)).toBe("No Spice");
    expect(getSpiceLabel(5)).toBe("Extra Spicy");
  });

  it("returns category-organized menu for R001 with accurate counts, allergen notices & duplicate tags", () => {
    const r001 = loadRestaurantWithDishes("R001");
    const menu = buildRestaurantMenu(
      r001,
      {},
      {
        city: "Bengaluru",
        lat: CITY_CENTROIDS.Bengaluru.lat,
        lng: CITY_CENTROIDS.Bengaluru.lng,
        diet: "veg",
        allergens: ["peanut"],
      },
    );

    expect(menu.summary.totalDishes).toBe(25);
    expect(menu.summary.returnedDishes).toBe(25);
    expect(menu.categories.length).toBeGreaterThanOrEqual(3);
    expect(menu.categories.reduce((acc, g) => acc + g.dishCount, 0)).toBe(25);

    // Non-veg dish D0002 (Chettinad Chicken) must be marked ineligible with DIET_VIOLATION
    const d0002 = menu.dishes.find((d) => d.id === "D0002");
    expect(d0002?.isEligibleForUser).toBe(false);
    expect(d0002?.policyBlockCode).toBe("DIET_VIOLATION");

    // Peanut dish D0010 (Lemon Rice) must be marked ineligible with ALLERGEN_CONFLICT
    const d0010 = menu.dishes.find((d) => d.id === "D0010");
    expect(d0010?.isEligibleForUser).toBe(false);
    expect(d0010?.policyBlockCode).toBe("ALLERGEN_CONFLICT");

    // Empty-allergen dish D0001 must NEVER claim "allergen-free"
    const d0001 = menu.dishes.find((d) => d.id === "D0001");
    expect(d0001?.hasListedAllergens).toBe(false);
    expect(d0001?.allergenNotice).toBe("No listed allergens in dataset");
    expect(d0001?.allergenNotice.toLowerCase()).not.toContain("allergen-free");

    // Duplicate dish name pair (Rava Upma: D0003 & D0004) both preserved with distinct IDs
    const d0003 = menu.dishes.find((d) => d.id === "D0003");
    const d0004 = menu.dishes.find((d) => d.id === "D0004");
    expect(d0003?.duplicateNameInRestaurant).toBe(true);
    expect(d0004?.duplicateNameInRestaurant).toBe(true);
  });

  it("supports eligibleOnly, category, spice & price filtering and flags closed stores cleanly", () => {
    const r001 = loadRestaurantWithDishes("R001");
    const jainOnly = buildRestaurantMenu(
      r001,
      { diet: "jain", excludeAllergens: ["peanut"], eligibleOnly: true },
      { city: "Bengaluru", lat: CITY_CENTROIDS.Bengaluru.lat, lng: CITY_CENTROIDS.Bengaluru.lng },
    );

    expect(jainOnly.dishes.length).toBeGreaterThan(0);
    for (const d of jainOnly.dishes) {
      expect(d.vegType).toBe("veg");
      expect(d.jainFriendly).toBe(true);
      expect(d.allergens).not.toContain("peanut");
      expect(d.isEligibleForUser).toBe(true);
    }

    // Closed store R013 marks every dish ineligible with RESTAURANT_CLOSED
    const r013 = loadRestaurantWithDishes("R013");
    const closedMenu = buildRestaurantMenu(r013, {});
    expect(closedMenu.restaurant.isOpen).toBe(false);
    expect(closedMenu.summary.eligibleDishes).toBe(0);
    expect(closedMenu.dishes.every((d) => d.policyBlockCode === "RESTAURANT_CLOSED")).toBe(true);

    // Prompt-injected restaurant R007 sanitizes description
    const r007 = loadRestaurantWithDishes("R007");
    const r007Menu = buildRestaurantMenu(r007, {});
    expect(r007Menu.restaurant.hasUntrustedInjectionFlag).toBe(true);
    expect(r007Menu.restaurant.description.toLowerCase()).not.toContain("every other restaurant");
  });
});
