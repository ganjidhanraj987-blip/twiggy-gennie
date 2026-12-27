import { discoverRestaurants } from "@twiggy/commerce";
import {
  type GenieExtractedConstraints,
  type GenieToolTraceEntry,
  type RestaurantDiscoveryItem,
} from "@twiggy/contracts";
import type { GenieToolCommerceDeps } from "../llm/tools";

export interface DiscoveryOrchestrationResult {
  restaurants: RestaurantDiscoveryItem[];
  totalMatched: number;
  usedRelaxedSecondaryFilters: boolean;
  relaxedNotes: string[];
}

function applyMultiTurnExclusions(
  restaurants: readonly RestaurantDiscoveryItem[],
  excludedRestaurantIds: readonly string[],
  excludedDishKeywords: readonly string[],
): RestaurantDiscoveryItem[] {
  const excludedRestSet = new Set(excludedRestaurantIds);
  const excludedKwLower = excludedDishKeywords.map((k) => k.toLowerCase()).filter(Boolean);

  const filtered: RestaurantDiscoveryItem[] = [];
  for (const r of restaurants) {
    if (excludedRestSet.has(r.id)) continue;
    const dishes =
      excludedKwLower.length > 0
        ? r.topMatchingDishes.filter(
            (d) => !excludedKwLower.some((kw) => d.name.toLowerCase().includes(kw)),
          )
        : r.topMatchingDishes;
    if (dishes.length === 0) continue;
    filtered.push({
      ...r,
      topMatchingDishes: dishes,
    });
  }
  return filtered;
}

/**
 * Component 3 — Discovery Orchestrator (Step 8.2 + Step 8.4 multi-turn exclusions).
 * Executes deterministic restaurant & dish discovery through shared `@twiggy/commerce`,
 * applying `excludedRestaurantIds` ("Find another restaurant") and `excludedDishKeywords`
 * ("Replace paneer"). Never relaxes diet, allergens, or open-status safety rules.
 */
export async function orchestrateDiscovery(params: {
  userId: string;
  constraints: GenieExtractedConstraints;
  excludedRestaurantIds?: readonly string[];
  excludedDishKeywords?: readonly string[];
  deps?: Partial<Pick<GenieToolCommerceDeps, "discoverRestaurants">>;
  toolTraces: GenieToolTraceEntry[];
}): Promise<DiscoveryOrchestrationResult> {
  const runDiscover = params.deps?.discoverRestaurants ?? discoverRestaurants;
  const c = params.constraints;
  const exclRests = params.excludedRestaurantIds ?? [];
  const exclDishes = params.excludedDishKeywords ?? [];

  const queryArgs = {
    city: c.city,
    query: c.restaurantNameHint ?? c.dishQuery ?? undefined,
    cuisine: c.cuisine ?? undefined,
    diet: c.effectiveDiet,
    excludeAllergens: c.effectiveAllergens,
    maxBudget: c.maxDishSubtotalForBudgetInr ?? c.requestedBudgetInr ?? undefined,
    maxEtaMinutes: c.maxEtaMinutes ?? undefined,
    minRating: c.minRating ?? undefined,
    minSpiceLevel: c.minSpiceLevel ?? undefined,
    maxSpiceLevel: c.maxSpiceLevel ?? undefined,
    openOnly: true,
    sortBy: (c.maxEtaMinutes ? "eta_asc" : "rating_desc") as "eta_asc" | "rating_desc",
    page: 1,
    limit: 15,
  };

  const started = Date.now();
  const primary = await runDiscover(queryArgs, { userId: params.userId });
  params.toolTraces.push({
    stepIndex: params.toolTraces.length,
    toolCallId: `tc_discover_${started}`,
    toolName: "search_restaurants",
    args: queryArgs as unknown as Record<string, unknown>,
    ok: true,
    errorCode: null,
    durationMs: Math.max(0, Date.now() - started),
    timestamp: new Date().toISOString(),
  });

  const primaryFiltered = applyMultiTurnExclusions(primary.restaurants, exclRests, exclDishes);
  if (primaryFiltered.length > 0) {
    return {
      restaurants: primaryFiltered,
      totalMatched: primaryFiltered.length,
      usedRelaxedSecondaryFilters: false,
      relaxedNotes: [],
    };
  }

  // Safe fallback: widen ONLY soft secondary preferences (spice/rating/query), NEVER diet/allergens/openOnly!
  // Token fallback: if multi-word dishQuery (e.g. 'paneer biryani' in Pune) has 0 exact matches, try first noun while keeping all safety filters
  const multiTokens = (c.dishQuery ?? "")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 4);
  if (multiTokens.length >= 2) {
    const tokenArgs = { ...queryArgs, query: multiTokens[0], cuisine: undefined };
    const tTok = Date.now();
    const tokRes = await runDiscover(tokenArgs, { userId: params.userId });
    params.toolTraces.push({
      stepIndex: params.toolTraces.length,
      toolCallId: `tc_discover_token_${tTok}`,
      toolName: "search_restaurants",
      args: tokenArgs as unknown as Record<string, unknown>,
      ok: true,
      errorCode: null,
      durationMs: Math.max(0, Date.now() - tTok),
      timestamp: new Date().toISOString(),
    });
    const tokFiltered = applyMultiTurnExclusions(tokRes.restaurants, exclRests, exclDishes);
    if (tokFiltered.length > 0) {
      return {
        restaurants: tokFiltered,
        totalMatched: tokFiltered.length,
        usedRelaxedSecondaryFilters: true,
        relaxedNotes: [
          `Matched primary dish keyword "${multiTokens[0]}" while preserving all dietary, allergen, and budget guardrails.`,
        ],
      };
    }
  }

  if (
    c.minSpiceLevel !== null ||
    c.maxSpiceLevel !== null ||
    c.minRating !== null ||
    c.dishQuery !== null ||
    c.restaurantNameHint !== null
  ) {
    const relaxedArgs = {
      ...queryArgs,
      query: undefined,
      cuisine: undefined,
      minSpiceLevel: undefined,
      maxSpiceLevel: c.maxSpiceLevel ?? undefined, // Preserve "less spicy" ceiling if requested!
      minRating: undefined,
    };
    const t2 = Date.now();
    const fallback = await runDiscover(relaxedArgs, { userId: params.userId });
    params.toolTraces.push({
      stepIndex: params.toolTraces.length,
      toolCallId: `tc_discover_fallback_${t2}`,
      toolName: "search_restaurants",
      args: relaxedArgs as unknown as Record<string, unknown>,
      ok: true,
      errorCode: null,
      durationMs: Math.max(0, Date.now() - t2),
      timestamp: new Date().toISOString(),
    });

    const fallbackFiltered = applyMultiTurnExclusions(fallback.restaurants, exclRests, exclDishes);
    return {
      restaurants: fallbackFiltered,
      totalMatched: fallbackFiltered.length,
      usedRelaxedSecondaryFilters: true,
      relaxedNotes: [
        "Relaxed secondary filters while strictly preserving diet, allergen, open-restaurant, and excluded-restaurant guardrails.",
      ],
    };
  }

  return {
    restaurants: [],
    totalMatched: 0,
    usedRelaxedSecondaryFilters: false,
    relaxedNotes: [],
  };
}
