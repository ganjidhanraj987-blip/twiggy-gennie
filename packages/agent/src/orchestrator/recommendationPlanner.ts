import { calculateCartTotals } from "@twiggy/commerce";
import {
  type GenieExtractedConstraints,
  type GenieRecommendationCard,
  type PreferenceMemorySummary,
  type RestaurantDiscoveryItem,
} from "@twiggy/contracts";
import { applyPreferenceMemoryBoost } from "./preferenceMemory";

/**
 * Component 4 — Recommendation Planner.
 * Ranks validated, policy-eligible restaurant/dish candidates deterministically
 * using multi-factor scoring:
 *   - Restaurant & dish rating quality (0–35 pts)
 *   - All-inclusive budget fit including delivery fee & 5% GST (0–25 pts)
 *   - Delivery ETA speed & constraint fit (0–20 pts)
 *   - Spice preference & query relevance (0–15 pts)
 *   - Jain certification bonus when Jain diet is active (0–5 pts)
 */
export function planRecommendations(params: {
  restaurants: readonly RestaurantDiscoveryItem[];
  constraints: GenieExtractedConstraints;
  maxResults?: number;
  preferenceMemory?: PreferenceMemorySummary | null;
}): GenieRecommendationCard[] {
  const { constraints } = params;
  const maxResults = Math.max(1, Math.min(10, params.maxResults ?? 5));
  const qty = Math.max(1, constraints.quantity ?? 1);
  const targetBudget = constraints.requestedBudgetInr ?? constraints.defaultBudgetInr;
  const dishQueryTokens = (constraints.dishQuery ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const candidates: Array<Omit<GenieRecommendationCard, "rank">> = [];

  for (const rest of params.restaurants) {
    for (const dish of rest.topMatchingDishes) {
      const totals = calculateCartTotals([{ unitPrice: dish.price, quantity: qty }]);
      const rationale: string[] = [];

      // 1. Rating score (max 35)
      const avgRating = (rest.rating + dish.rating) / 2;
      let score = Math.min(35, Math.round((avgRating / 5) * 35));
      if (rest.rating >= 4.4) rationale.push(`Highly rated (${rest.rating.toFixed(1)}/5)`);

      // 2. All-inclusive budget fit (max 25)
      if (totals.total <= targetBudget) {
        score += 25;
        rationale.push(`Fits ₹${targetBudget} all-inclusive budget (₹${totals.total} total)`);
      } else if (constraints.requestedBudgetInr === null && totals.total <= targetBudget * 1.15) {
        score += 10;
      } else if (constraints.requestedBudgetInr !== null) {
        // Hard penalty for exceeding explicit current-request budget
        score -= 30;
      }

      // 3. ETA score (max 20)
      if (constraints.maxEtaMinutes !== null) {
        if (rest.etaMinutes <= constraints.maxEtaMinutes) {
          score += 20;
          rationale.push(
            `Arrives in ${rest.etaMinutes} min (within ${constraints.maxEtaMinutes} min limit)`,
          );
        } else {
          score -= 20;
        }
      } else {
        score += Math.max(4, Math.min(20, Math.round(24 - rest.etaMinutes / 3)));
        rationale.push(`Est. ${rest.etaMinutes} min delivery`);
      }

      // 4. Spice & query match (max 15)
      const nameLower = dish.name.toLowerCase();
      const matchedTokens = dishQueryTokens.filter((t) => nameLower.includes(t));
      if (matchedTokens.length > 0) {
        score += Math.min(10, matchedTokens.length * 5);
        rationale.push(`Matches "${matchedTokens.join(", ")}"`);
      }
      if (
        (constraints.minSpiceLevel !== null && dish.spiceLevel >= constraints.minSpiceLevel) ||
        (constraints.maxSpiceLevel !== null && dish.spiceLevel <= constraints.maxSpiceLevel)
      ) {
        score += 5;
        rationale.push(`Spice level ${dish.spiceLevel}/5`);
      }

      // 5. Jain certification highlight (max 5)
      if (constraints.effectiveDiet === "jain" && dish.jainFriendly) {
        score += 5;
        rationale.push("Certified Jain-friendly");
      }

      candidates.push({
        score: Math.max(0, Math.min(100, score)),
        restaurantId: rest.id,
        restaurantName: rest.name,
        city: rest.city,
        cuisine: rest.cuisine,
        rating: rest.rating,
        estimatedMinutes: rest.etaMinutes,
        dishId: dish.id,
        dishName: dish.name,
        dishPriceInr: dish.price,
        estimatedAllInclusiveTotalInr: totals.total,
        vegType: dish.vegType,
        jainFriendly: dish.jainFriendly,
        spiceLevel: dish.spiceLevel,
        allergens: [...dish.allergens],
        allergenNotice: dish.allergenNotice,
        rationale,
      });
    }
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.estimatedAllInclusiveTotalInr !== b.estimatedAllInclusiveTotalInr) {
      return a.estimatedAllInclusiveTotalInr - b.estimatedAllInclusiveTotalInr;
    }
    return a.estimatedMinutes - b.estimatedMinutes;
  });

  const seenRecKey = new Set<string>();
  const dedupedCandidates = candidates.filter((c) => {
    const base = c.dishName
      .replace(/\s*\((regular|large|combo|special)\)\s*$/i, "")
      .trim()
      .toLowerCase();
    const key = `${c.restaurantId}::${base}`;
    if (seenRecKey.has(key)) return false;
    seenRecKey.add(key);
    return true;
  });

  const ranked = dedupedCandidates.map((c, idx) => ({
    rank: idx + 1,
    ...c,
  }));
  const personalized = params.preferenceMemory
    ? applyPreferenceMemoryBoost(ranked, params.preferenceMemory)
    : ranked;
  return personalized.slice(0, maxResults);
}
