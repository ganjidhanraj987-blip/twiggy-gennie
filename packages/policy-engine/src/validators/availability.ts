import type { PolicyCheckResult, PolicyDish, PolicyRestaurant } from "../types";

function parseHhMm(value: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

/**
 * Step 6.1 — Validates restaurant operational status (isActive, isOpen & optional hours).
 */
export function validateRestaurantAvailability(
  restaurant: PolicyRestaurant,
  evaluateAt?: Date,
): PolicyCheckResult {
  if (restaurant.isActive === false) {
    return {
      allowed: false,
      code: "RESTAURANT_CLOSED",
      category: "RESTAURANT_AVAILABILITY",
      reason: `Restaurant "${restaurant.name}" (${restaurant.id}) is inactive.`,
    };
  }

  if (!restaurant.isOpen) {
    return {
      allowed: false,
      code: "RESTAURANT_CLOSED",
      category: "RESTAURANT_AVAILABILITY",
      reason: `Restaurant "${restaurant.name}" (${restaurant.id}) is currently closed.`,
    };
  }

  if (evaluateAt && restaurant.hours && restaurant.hours.length > 0) {
    const day = evaluateAt.getDay();
    const today = restaurant.hours.find((h) => h.dayOfWeek === day);
    if (today) {
      if (today.isClosedDay) {
        return {
          allowed: false,
          code: "RESTAURANT_CLOSED",
          category: "RESTAURANT_AVAILABILITY",
          reason: `Restaurant "${restaurant.name}" (${restaurant.id}) is closed today.`,
        };
      }
      const openM = parseHhMm(today.openTime);
      const closeM = parseHhMm(today.closeTime);
      const nowM = evaluateAt.getHours() * 60 + evaluateAt.getMinutes();
      if (openM !== null && closeM !== null) {
        const within =
          closeM >= openM ? nowM >= openM && nowM <= closeM : nowM >= openM || nowM <= closeM;
        if (!within) {
          return {
            allowed: false,
            code: "RESTAURANT_CLOSED",
            category: "RESTAURANT_AVAILABILITY",
            reason: `Restaurant "${restaurant.name}" (${restaurant.id}) is outside operating hours (${today.openTime}-${today.closeTime}).`,
          };
        }
      }
    }
  }

  return { allowed: true, category: "RESTAURANT_AVAILABILITY" };
}

/**
 * Step 6.1 — Validates dish availability, stock count, restaurant binding & price integrity.
 */
export function validateDishAvailability(
  dish: PolicyDish,
  options: { expectedRestaurantId?: string; requestedQuantity?: number } = {},
): PolicyCheckResult {
  if (!dish.available) {
    return {
      allowed: false,
      code: "DISH_UNAVAILABLE",
      category: "DISH_AVAILABILITY",
      reason: `Dish "${dish.name}" (${dish.id}) is currently unavailable.`,
    };
  }

  const qty = options.requestedQuantity ?? 1;
  if (dish.stockCount !== undefined && dish.stockCount !== null && dish.stockCount < qty) {
    return {
      allowed: false,
      code: "DISH_UNAVAILABLE",
      category: "DISH_AVAILABILITY",
      reason: `Only ${dish.stockCount} portion(s) of "${dish.name}" remaining (requested ${qty}).`,
    };
  }

  if (
    options.expectedRestaurantId &&
    dish.restaurantId &&
    dish.restaurantId !== options.expectedRestaurantId
  ) {
    return {
      allowed: false,
      code: "DIFFERENT_RESTAURANT_CONFLICT",
      category: "DISH_AVAILABILITY",
      reason: `Dish "${dish.name}" (${dish.id}) belongs to restaurant ${dish.restaurantId}, not ${options.expectedRestaurantId}.`,
    };
  }

  if (dish.price !== undefined && (!Number.isFinite(dish.price) || dish.price <= 0)) {
    return {
      allowed: false,
      code: "VALIDATION_ERROR",
      category: "DISH_AVAILABILITY",
      reason: `Dish "${dish.name}" (${dish.id}) has an invalid price.`,
    };
  }

  return { allowed: true, category: "DISH_AVAILABILITY" };
}
