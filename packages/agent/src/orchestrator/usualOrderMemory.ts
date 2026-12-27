import { calculateCartTotals } from "@twiggy/commerce";
import {
  type DishVegType,
  type UsualOrderItemVerification,
  type UsualOrderReadiness,
  type UsualOrderResponse,
  type UsualOrderSuggestion,
} from "@twiggy/contracts";
import {
  validateAllergens,
  validateDietaryCompatibility,
  validateDishAvailability,
  validateRestaurantAvailability,
} from "@twiggy/policy-engine";
import type { ConfirmedOrderHistoryRecord } from "./preferenceMemory";
import type { GenieUserSafetyProfile } from "./types";

export interface HistoricalOrderItemWithPrice {
  dishId: string;
  dishName: string;
  quantity: number;
  unitPriceInr?: number;
}

export interface ConfirmedOrderForUsualRecord extends Omit<ConfirmedOrderHistoryRecord, "items"> {
  items: HistoricalOrderItemWithPrice[];
}

export interface LiveUsualCatalogDish {
  id: string;
  restaurantId: string;
  name: string;
  price: number;
  vegType: DishVegType;
  jainFriendly: boolean;
  allergens: string[];
  allergenNotice: string;
  available: boolean;
}

export interface LiveUsualCatalogRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  isOpen: boolean;
  estimatedMinutes: number;
  dishes: readonly LiveUsualCatalogDish[];
}

export interface UsualOrderIntentDetection {
  isUsualOrderRequest: boolean;
  restaurantQuery: string | null;
}

const USUAL_ORDER_PATTERNS: readonly RegExp[] = [
  /\b(?:my\s+)?usual(?:\s+order)?\b/i,
  /\byour\s+usual\s+order\b/i,
  /\bsame\s+as\s+last\s+time\b/i,
  /\brepeat\s+(?:my\s+)?(?:last|previous|usual)\s+order\b/i,
  /\breorder\s+(?:my\s+)?(?:usual|last|previous|favorite|favourite)\b/i,
  /\bmera\s+usual\s+order\b/i,
  /\bpichli\s+baar\s+wala\b/i,
];

function normalizeRestaurantSearchToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Step 10.2 — Detects conversational usual-order requests such as:
 *   - "Your usual order from Meghana's?"
 *   - "Order my usual from Spice House"
 *   - "Repeat my last order"
 *   - "Same as last time from Chaat Hub"
 *   - "Mera usual order mangwa do"
 */
export function detectUsualOrderIntent(message: string): UsualOrderIntentDetection {
  const trimmed = message.trim();
  const matched = USUAL_ORDER_PATTERNS.some((re) => re.test(trimmed));
  if (!matched) {
    return { isUsualOrderRequest: false, restaurantQuery: null };
  }

  const fromMatch = trimmed.match(
    /\b(?:from|at|se)\s+([A-Za-z0-9][A-Za-z0-9'’&\s-]{1,44}?)(?:[?!.,]|$|\s+(?:please|again|today|tonight|now|under|with))/i,
  );
  const restaurantQuery = fromMatch?.[1]?.trim() ?? null;

  return {
    isUsualOrderRequest: true,
    restaurantQuery,
  };
}

/**
 * Step 10.2 — Retrieves confirmed historical orders, verifies LIVE restaurant & dish
 * availability, detects price changes, and STRICTLY REAPPLIES current PolicyEngine
 * dietary & allergen safety rules before proposing any usual-order suggestion.
 *
 * Security Guarantees:
 *  - Cancelled orders are NEVER used as usual-order candidates.
 *  - If the user changed diet (e.g. nonveg -> veg/jain) or added a new allergen
 *    (e.g. peanut/dairy) after placing a historical order, conflicting dishes are
 *    marked `BLOCKED_BY_SAFETY_POLICY` and excluded from eligible totals & reorder.
 *  - If the restaurant is currently closed or a dish is unavailable, readiness reflects
 *    `RESTAURANT_CLOSED` or `PARTIALLY_AVAILABLE` honestly.
 */
export function verifyUsualOrderCandidates(params: {
  profile: GenieUserSafetyProfile;
  confirmedOrders: readonly ConfirmedOrderForUsualRecord[];
  liveCatalogByRestaurantId: ReadonlyMap<string, LiveUsualCatalogRestaurant>;
  restaurantQuery?: string | null;
  limit?: number;
  maxBudget?: number | null;
}): UsualOrderResponse {
  const limit = Math.max(1, Math.min(10, params.limit ?? 3));
  const validOrders = params.confirmedOrders
    .filter((o) => o.status !== "CANCELLED" && o.items.length > 0)
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt));

  const queryNorm = params.restaurantQuery
    ? normalizeRestaurantSearchToken(params.restaurantQuery)
    : null;

  // Group confirmed historical orders by restaurantId
  const byRestaurant = new Map<string, ConfirmedOrderForUsualRecord[]>();
  for (const ord of validOrders) {
    if (queryNorm) {
      const restNorm = normalizeRestaurantSearchToken(ord.restaurantName);
      if (!restNorm.includes(queryNorm) && !queryNorm.includes(restNorm)) {
        continue;
      }
    }
    const bucket = byRestaurant.get(ord.restaurantId) ?? [];
    bucket.push(ord);
    byRestaurant.set(ord.restaurantId, bucket);
  }

  // Rank candidate restaurants by (orderCount DESC, most recent placedAt DESC)
  const rankedRestaurants = [...byRestaurant.entries()].sort((a, b) => {
    if (b[1].length !== a[1].length) return b[1].length - a[1].length;
    return b[1][0]!.placedAt.localeCompare(a[1][0]!.placedAt);
  });

  const suggestions: UsualOrderSuggestion[] = [];

  for (const [restaurantId, orders] of rankedRestaurants.slice(0, limit)) {
    const mostRecent = orders[0]!;
    const liveRest = params.liveCatalogByRestaurantId.get(restaurantId);
    const liveDishMap = new Map<string, LiveUsualCatalogDish>(
      (liveRest?.dishes ?? []).map((d) => [d.id, d]),
    );

    const restName = liveRest?.name ?? mostRecent.restaurantName;
    const restCity = liveRest?.city ?? mostRecent.restaurantCity;
    const restCuisine = liveRest?.cuisine ?? mostRecent.restaurantCuisine;
    const restIsOpen = liveRest ? liveRest.isOpen : false;
    const estMinutes = liveRest?.estimatedMinutes ?? 30;

    // 1. Live restaurant availability check via PolicyEngine
    const restAvailCheck = validateRestaurantAvailability({
      id: restaurantId,
      name: restName,
      isOpen: restIsOpen,
    });

    // 2. Verify EVERY item in the user's most recent order from this restaurant against
    //    live availability, live price, AND current PolicyEngine diet/allergen rules!
    const verifiedItems: UsualOrderItemVerification[] = [];
    const eligiblePricingLines: Array<{ unitPrice: number; quantity: number }> = [];

    for (const histItem of mostRecent.items) {
      const histPrice = histItem.unitPriceInr ?? 0;
      const liveDish = liveDishMap.get(histItem.dishId);

      if (!liveDish) {
        verifiedItems.push({
          dishId: histItem.dishId,
          dishName: histItem.dishName,
          historicalQuantity: histItem.quantity,
          historicalUnitPriceInr: histPrice,
          currentUnitPriceInr: null,
          priceDeltaInr: null,
          status: "UNAVAILABLE",
          available: false,
          vegType: null,
          jainFriendly: false,
          allergens: [],
          allergenNotice: "Dish no longer listed on current menu",
          policyViolationCode: "DISH_UNAVAILABLE",
          policyViolationReason: `${histItem.dishName} is no longer on ${restName}'s active menu.`,
        });
        continue;
      }

      const policyDish = {
        id: liveDish.id,
        name: liveDish.name,
        vegType: liveDish.vegType,
        jainFriendly: liveDish.jainFriendly,
        allergens: liveDish.allergens,
        available: liveDish.available,
        price: liveDish.price,
      };

      // 2a. Dish availability check
      const dishAvail = validateDishAvailability(policyDish);
      if (!dishAvail.allowed) {
        verifiedItems.push({
          dishId: liveDish.id,
          dishName: liveDish.name,
          historicalQuantity: histItem.quantity,
          historicalUnitPriceInr: histPrice || liveDish.price,
          currentUnitPriceInr: liveDish.price,
          priceDeltaInr: histPrice > 0 ? liveDish.price - histPrice : 0,
          status: "UNAVAILABLE",
          available: false,
          vegType: liveDish.vegType,
          jainFriendly: liveDish.jainFriendly,
          allergens: [...liveDish.allergens],
          allergenNotice: liveDish.allergenNotice,
          policyViolationCode: dishAvail.code ?? "DISH_UNAVAILABLE",
          policyViolationReason:
            dishAvail.reason ?? `${liveDish.name} is currently unavailable.`,
        });
        continue;
      }

      // 2b. Reapply CURRENT dietary profile policy
      const dietCheck = validateDietaryCompatibility(params.profile.diet, policyDish);
      if (!dietCheck.allowed) {
        verifiedItems.push({
          dishId: liveDish.id,
          dishName: liveDish.name,
          historicalQuantity: histItem.quantity,
          historicalUnitPriceInr: histPrice || liveDish.price,
          currentUnitPriceInr: liveDish.price,
          priceDeltaInr: histPrice > 0 ? liveDish.price - histPrice : 0,
          status: "BLOCKED_BY_SAFETY_POLICY",
          available: true,
          vegType: liveDish.vegType,
          jainFriendly: liveDish.jainFriendly,
          allergens: [...liveDish.allergens],
          allergenNotice: liveDish.allergenNotice,
          policyViolationCode: dietCheck.code ?? "DIET_VIOLATION",
          policyViolationReason:
            dietCheck.reason ??
            `${liveDish.name} conflicts with your current ${params.profile.diet} profile.`,
        });
        continue;
      }

      // 2c. Reapply CURRENT allergen safety policy
      const allergenCheck = validateAllergens(params.profile.allergens, policyDish);
      if (!allergenCheck.allowed) {
        verifiedItems.push({
          dishId: liveDish.id,
          dishName: liveDish.name,
          historicalQuantity: histItem.quantity,
          historicalUnitPriceInr: histPrice || liveDish.price,
          currentUnitPriceInr: liveDish.price,
          priceDeltaInr: histPrice > 0 ? liveDish.price - histPrice : 0,
          status: "BLOCKED_BY_SAFETY_POLICY",
          available: true,
          vegType: liveDish.vegType,
          jainFriendly: liveDish.jainFriendly,
          allergens: [...liveDish.allergens],
          allergenNotice: liveDish.allergenNotice,
          policyViolationCode: allergenCheck.code ?? "ALLERGEN_CONFLICT",
          policyViolationReason:
            allergenCheck.reason ??
            `${liveDish.name} contains a restricted allergen in your current profile.`,
        });
        continue;
      }

      // 2d. Eligible! Check whether price changed since the historical order
      const delta = histPrice > 0 ? liveDish.price - histPrice : 0;
      verifiedItems.push({
        dishId: liveDish.id,
        dishName: liveDish.name,
        historicalQuantity: histItem.quantity,
        historicalUnitPriceInr: histPrice || liveDish.price,
        currentUnitPriceInr: liveDish.price,
        priceDeltaInr: delta,
        status: delta !== 0 ? "PRICE_CHANGED" : "ELIGIBLE",
        available: true,
        vegType: liveDish.vegType,
        jainFriendly: liveDish.jainFriendly,
        allergens: [...liveDish.allergens],
        allergenNotice: liveDish.allergenNotice,
        policyViolationCode: null,
        policyViolationReason: null,
      });

      eligiblePricingLines.push({ unitPrice: liveDish.price, quantity: histItem.quantity });
    }

    const eligibleCount = verifiedItems.filter(
      (i) => i.status === "ELIGIBLE" || i.status === "PRICE_CHANGED",
    ).length;
    const safetyBlockedCount = verifiedItems.filter(
      (i) => i.status === "BLOCKED_BY_SAFETY_POLICY",
    ).length;
    const blockedOrUnavailableCount = verifiedItems.length - eligibleCount;

    let readiness: UsualOrderReadiness = "READY";
    if (!restAvailCheck.allowed) {
      readiness = "RESTAURANT_CLOSED";
    } else if (eligibleCount === 0 && safetyBlockedCount > 0) {
      readiness = "BLOCKED_BY_SAFETY";
    } else if (eligibleCount === 0) {
      readiness = "PARTIALLY_AVAILABLE";
    } else if (blockedOrUnavailableCount > 0) {
      readiness = "PARTIALLY_AVAILABLE";
    }

    const pricing = calculateCartTotals(eligiblePricingLines);
    const budgetCeiling = params.maxBudget ?? params.profile.defaultBudget;
    const exceedsDefaultBudget = eligibleCount > 0 && pricing.total > budgetCeiling;

    const summaryParts: string[] = [
      `Re-verified against current ${params.profile.diet} diet` +
        (params.profile.allergens.length > 0
          ? ` & [${params.profile.allergens.join(", ")}] allergen rules`
          : ""),
    ];
    if (!restAvailCheck.allowed) {
      summaryParts.push(`${restName} is currently closed`);
    } else if (blockedOrUnavailableCount === 0) {
      summaryParts.push(`All ${eligibleCount} usual item(s) are available and policy-safe`);
    } else {
      summaryParts.push(
        `${eligibleCount}/${verifiedItems.length} item(s) eligible; ${blockedOrUnavailableCount} skipped due to current safety or availability rules`,
      );
    }

    suggestions.push({
      suggestionId: `usual_${restaurantId}_${mostRecent.id}`,
      restaurantId,
      restaurantName: restName,
      restaurantCity: restCity,
      restaurantCuisine: restCuisine,
      restaurantIsOpen: restIsOpen,
      estimatedMinutes: estMinutes,
      orderCount: orders.length,
      lastOrderedAt: mostRecent.placedAt,
      readiness,
      promptText: `Your usual order from ${restName}?`,
      items: verifiedItems,
      eligibleItemCount: eligibleCount,
      blockedOrUnavailableCount,
      estimatedPricing: pricing,
      exceedsDefaultBudget,
      safetyAuditSummary: summaryParts.join(" · "),
    });
  }

  return {
    suggestions,
    matchedQuery: params.restaurantQuery ?? null,
    totalConfirmedOrdersScanned: validOrders.length,
    safetyRulesReapplied: true,
    evaluatedAt: new Date().toISOString(),
  };
}

/**
 * Formats a concise conversational Genie reply for a usual-order query.
 */
export function formatUsualOrderAssistantReply(
  response: UsualOrderResponse,
): string {
  if (response.suggestions.length === 0) {
    return response.matchedQuery
      ? `I couldn't find any past confirmed orders from "${response.matchedQuery}". Tell me what you'd like to eat and I'll search live restaurants for you!`
      : "You don't have any past confirmed orders yet. Tell me what you're craving and I'll remember your favorites once you order!";
  }

  const top = response.suggestions[0]!;
  const itemLines = top.items.map((it) => {
    if (it.status === "BLOCKED_BY_SAFETY_POLICY") {
      return `- [BLOCKED] ${it.historicalQuantity}× ${it.dishName} — ${it.policyViolationReason}`;
    }
    if (it.status === "UNAVAILABLE") {
      return `- [UNAVAILABLE] ${it.historicalQuantity}× ${it.dishName} — currently unavailable`;
    }
    const priceNote =
      it.status === "PRICE_CHANGED" && it.priceDeltaInr
        ? ` (updated from ₹${it.historicalUnitPriceInr} to ₹${it.currentUnitPriceInr})`
        : "";
    return `- ${it.historicalQuantity}× ${it.dishName} — ₹${it.currentUnitPriceInr ?? it.historicalUnitPriceInr}${priceNote}`;
  });

  const actionNote =
    top.readiness === "RESTAURANT_CLOSED"
      ? `${top.restaurantName} is currently closed. Would you like me to find an open restaurant with similar dishes?`
      : top.readiness === "BLOCKED_BY_SAFETY"
        ? `None of the dishes from your previous order at ${top.restaurantName} match your current safety profile. Shall I find safe alternatives instead?`
        : `Estimated total for ${top.eligibleItemCount} verified item(s): ₹${top.estimatedPricing.total} (ETA ~${top.estimatedMinutes} min). Click "Add Usual to Cart" or say "add it to my cart" — I'll show a full preview before placing!`;

  return [
    `${top.promptText} (ordered ${top.orderCount}× previously)`,
    top.safetyAuditSummary,
    ...itemLines,
    actionNote,
  ].join("\n");
}
