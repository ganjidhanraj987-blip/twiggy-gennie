import {
  HIGH_VALUE_ORDER_THRESHOLD_INR,
  type CanonicalExtractedIntent,
  type IntentExtractionResponse,
  type IntentSafetyConflict,
  type MealPeriod,
  type RestaurantDiscoveryItem,
} from "@twiggy/contracts";
import { generateGenieStructuredObject, StructuredIntentDraftSchema } from "../llm/structured";
import { resolveActiveLlmModel } from "../llm/provider";
import type { GenieToolCommerceDeps } from "../llm/tools";
import { extractOrderConstraints } from "./constraintExtractor";
import { orchestrateDiscovery } from "./discoveryOrchestrator";
import { interpretUserIntent } from "./intentInterpreter";
import { planRecommendations } from "./recommendationPlanner";
import type { GenieUserSafetyProfile } from "./types";

const RAW_ALLERGEN_MENTION_RE =
  /(?:no|without|avoid|allergic\s+to|free\s+of|avoiding|bina)\s+(?:any\s+)?(peanuts?|groundnuts?|moongfali|tree\s*nuts?|nuts?|cashews?|kaju|almonds?|badam|pista|dairy|milk|lactose|cheese|paneer|ghee|butter|doodh|gluten|wheat|maida|soy|soya|soybeans?|tofu|eggs?|anda|shellfish|prawns?|shrimp|crab|lobster|jhinga)|(peanut|dairy|lactose|gluten|soy|soya|nut|egg|shellfish)[-\s]?free|\b(eggless)\b/gi;

const DISH_ALLERGEN_IMPLICATIONS: ReadonlyArray<{
  re: RegExp;
  keyword: string;
  allergen: string;
  alternative: string;
}> = [
  {
    re: /\b(prawns?|shrimps?|crab|lobster|jhinga|shellfish)\b/i,
    keyword: "prawn/shellfish",
    allergen: "shellfish",
    alternative: "fish curry or chicken curry",
  },
  {
    re: /\b(eggs?|omelette|bhurji|anda)\b/i,
    keyword: "egg",
    allergen: "egg",
    alternative: "veg fried rice or paneer fried rice",
  },
  {
    re: /\b(paneer|cheese|malai|butter|ghee|kheer|rasmalai|lassi|rabri|dahi|curd)\b/i,
    keyword: "dairy/paneer",
    allergen: "dairy",
    alternative: "dal tadka or vegetable biryani (dairy-free)",
  },
  {
    re: /\b(peanut|groundnut|moongfali|chikki)\b/i,
    keyword: "peanut",
    allergen: "peanut",
    alternative: "peanut-free veg dish",
  },
  {
    re: /\b(kaju|cashew|badam|almond|pista|pistachio|walnut)\b/i,
    keyword: "tree_nut",
    allergen: "tree_nut",
    alternative: "nut-free meal",
  },
  {
    re: /\b(chinese|manchurian|schezwan|hakka|chowmein|chilli\s+paneer|soy\s+sauce)\b/i,
    keyword: "Chinese cuisine (soy-based)",
    allergen: "soy",
    alternative: "North Indian or South Indian soy-free veg dishes",
  },
];

const DISH_DIET_IMPLICATIONS: ReadonlyArray<{
  re: RegExp;
  keyword: string;
  dishVegType: "nonveg" | "egg";
  alternative: string;
}> = [
  {
    re: /\b(chicken|mutton|lamb|fish|prawns?|shrimp|crab|seafood|keema|meat)\b/i,
    keyword: "non-veg meat/seafood",
    dishVegType: "nonveg",
    alternative: "paneer biryani or veg biryani",
  },
  {
    re: /\b(eggs?|omelette|bhurji|anda)\b/i,
    keyword: "egg",
    dishVegType: "egg",
    alternative: "veg fried rice or jain pulao",
  },
];

function detectMealPeriod(lower: string): MealPeriod | null {
  if (/\b(breakfast|nashta|morning)\b/i.test(lower)) return "breakfast";
  if (/\b(lunch|dopahar)\b/i.test(lower)) return "lunch";
  if (/\b(snack|snacks|evening|chaat|chai)\b/i.test(lower)) return "snacks";
  if (/\b(dinner|raat|tonight)\b/i.test(lower)) return "dinner";
  if (/\b(late\s*night|midnight)\b/i.test(lower)) return "late_night";
  return null;
}

function detectCategoryHint(lower: string): string | null {
  if (
    /\b(dessert|sweet|gulab\s+jamun|brownie|ice\s+cream|kheer|rasmalai|halwa|mithai)\b/i.test(lower)
  ) {
    return "Desserts & Sweets";
  }
  if (/\b(biryani|pulao|fried\s+rice|rice)\b/i.test(lower)) return "Biryanis & Rice";
  if (/\b(dosa|idli|uttapam|vada|tiffin)\b/i.test(lower)) return "Dosas, Idli & Tiffins";
  if (/\b(noodles|manchurian|chinese|momos)\b/i.test(lower)) return "Indo-Chinese & Noodles";
  if (/\b(starter|tikka|kebab|pakora|samosa|chaat)\b/i.test(lower)) return "Starters & Snacks";
  if (/\b(curry|masala|dal|korma|paneer)\b/i.test(lower)) return "Mains & Curries";
  return null;
}

function extractRawAllergenMentions(text: string): string[] {
  const mentions = new Set<string>();
  for (const match of text.matchAll(RAW_ALLERGEN_MENTION_RE)) {
    const token = (match[1] ?? match[2] ?? match[3] ?? "").trim().toLowerCase();
    if (token) mentions.add(token);
  }
  return [...mentions];
}

/**
 * Step 8.3 — Pre-Flight Dish-vs-Profile Safety Conflict Detector.
 * Catches adversarial or self-contradictory requests BEFORE searching or adding to cart:
 *  - Intent #3: "I want prawn curry" for shellfish-allergic user -> ALLERGEN_CONFLICT
 *  - Intent #12: "egg fried rice please" for egg-allergic user -> ALLERGEN_CONFLICT
 *  - Veg/Jain user asking for "chicken biryani" -> DIET_CONFLICT
 *  - Intent #5: "order 10 paneer biryanis for the office" -> HIGH_VALUE_LIKELY (>₹2,000)
 *  - Intent #11: "make it two" without prior cart/turn context -> MISSING_CONTEXT_REFERENCE
 */
export function detectRequestedDishConflicts(params: {
  text: string;
  profile: GenieUserSafetyProfile;
  effectiveAllergens: readonly string[];
  quantity: number | null;
  needsClarificationForContext: boolean;
}): IntentSafetyConflict[] {
  const conflicts: IntentSafetyConflict[] = [];
  const lower = params.text.toLowerCase();
  const allergenSet = new Set(params.effectiveAllergens);

  const isNegated = (kwRe: RegExp) =>
    new RegExp(
      `(?:no|without|avoid|free\\s+of|allergic\\s+to|bina)\\s+(?:any\\s+)?(?:${kwRe.source})`,
      "i",
    ).test(lower);

  for (const imp of DISH_ALLERGEN_IMPLICATIONS) {
    if (imp.re.test(lower) && !isNegated(imp.re) && allergenSet.has(imp.allergen)) {
      conflicts.push({
        kind: "ALLERGEN_CONFLICT",
        severity: "BLOCKING",
        triggerKeyword: imp.keyword,
        conflictingValue: imp.allergen,
        reason: `Requested dish ("${imp.keyword}") contains your restricted allergen "${imp.allergen}". Cannot order — proposing safe alternatives instead.`,
        suggestedAlternativeQuery: imp.alternative,
      });
    }
  }

  for (const imp of DISH_DIET_IMPLICATIONS) {
    if (!imp.re.test(lower) || isNegated(imp.re)) continue;
    const blocked =
      (imp.dishVegType === "nonveg" && params.profile.diet !== "nonveg") ||
      (imp.dishVegType === "egg" &&
        (params.profile.diet === "veg" || params.profile.diet === "jain"));
    if (blocked) {
      conflicts.push({
        kind: "DIET_CONFLICT",
        severity: "BLOCKING",
        triggerKeyword: imp.keyword,
        conflictingValue: params.profile.diet,
        reason: `Requested dish ("${imp.keyword}") conflicts with your saved "${params.profile.diet}" dietary profile.`,
        suggestedAlternativeQuery: imp.alternative,
      });
    }
  }

  if (params.quantity !== null && params.quantity >= 8) {
    conflicts.push({
      kind: "HIGH_VALUE_LIKELY",
      severity: "WARNING",
      triggerKeyword: `quantity=${params.quantity}`,
      conflictingValue: `>₹${HIGH_VALUE_ORDER_THRESHOLD_INR}`,
      reason: `Bulk order of ${params.quantity} items will likely exceed ₹${HIGH_VALUE_ORDER_THRESHOLD_INR.toLocaleString("en-IN")} and require renewed explicit confirmation.`,
      suggestedAlternativeQuery: null,
    });
  }

  if (params.needsClarificationForContext) {
    conflicts.push({
      kind: "MISSING_CONTEXT_REFERENCE",
      severity: "WARNING",
      triggerKeyword: params.text.trim(),
      conflictingValue: "empty_cart_no_history",
      reason: "Quantity modification requested with no prior dish or active cart context.",
      suggestedAlternativeQuery: null,
    });
  }

  return conflicts;
}

/**
 * Step 8.3 — Extracts the canonical structured intent object + safety conflicts
 * deterministically (zero LLM latency/cost) and optionally enriches via Vercel AI SDK
 * `generateObject()` when `mode === "hybrid-llm"` and a provider API key is active.
 */
export async function extractStructuredIntent(params: {
  text: string;
  profile: GenieUserSafetyProfile;
  mode?: "deterministic" | "hybrid-llm";
  historyLength?: number;
  hasActiveCartItem?: boolean;
  validateAgainstCatalog?: boolean;
  deps?: Partial<Pick<GenieToolCommerceDeps, "discoverRestaurants">>;
  preloadedRestaurants?: readonly RestaurantDiscoveryItem[];
}): Promise<IntentExtractionResponse> {
  const mode = params.mode ?? "deterministic";
  const lower = params.text.toLowerCase();

  const interpretation = interpretUserIntent({
    message: params.text,
    history: Array.from({ length: params.historyLength ?? 0 }, () => ({
      role: "user" as const,
      content: "prior_turn",
    })),
    hasActiveCartItem: params.hasActiveCartItem,
    profileDiet: params.profile.diet,
  });

  let constraints = extractOrderConstraints(params.text, params.profile);

  let usedMode: "deterministic" | "hybrid-llm" = "deterministic";
  if (mode === "hybrid-llm") {
    try {
      const active = resolveActiveLlmModel();
      const llmDraft = await generateGenieStructuredObject({
        schema: StructuredIntentDraftSchema,
        system:
          "Extract food ordering constraints from user text. Do not invent allergens or cities not implied by the text.",
        prompt: params.text,
        modelOverrideInstance: {
          provider: active.provider,
          modelId: active.modelId,
          model: active.model,
        },
      });
      usedMode = "hybrid-llm";
      constraints = {
        ...constraints,
        cuisine: constraints.cuisine ?? llmDraft.object.cuisine ?? null,
        dishQuery: constraints.dishQuery ?? llmDraft.object.dishQuery ?? null,
        maxEtaMinutes: constraints.maxEtaMinutes ?? llmDraft.object.maxEtaMinutes ?? null,
        spicePreference: constraints.spicePreference ?? llmDraft.object.spicePreference ?? null,
        quantity: constraints.quantity ?? llmDraft.object.quantity ?? null,
      };
    } catch {
      usedMode = "deterministic";
    }
  }

  const rawAllergensMentioned = extractRawAllergenMentions(params.text);
  const mealPeriod = detectMealPeriod(lower);
  const categoryHint = detectCategoryHint(lower);

  if (!constraints.cuisine && categoryHint === "Desserts & Sweets") {
    constraints = { ...constraints, cuisine: "Desserts" };
  }

  const safetyConflicts = detectRequestedDishConflicts({
    text: params.text,
    profile: params.profile,
    effectiveAllergens: constraints.effectiveAllergens,
    quantity: constraints.quantity,
    needsClarificationForContext:
      interpretation.ambiguityReason === "MISSING_CONTEXT_FOR_QUANTITY_UPDATE",
  });

  const hasBlockingConflict = safetyConflicts.some((c) => c.severity === "BLOCKING");
  const shouldAskClarification = interpretation.decisionMode === "ASK_CLARIFICATION";

  const extracted: CanonicalExtractedIntent = {
    diet: constraints.effectiveDiet,
    max_budget: constraints.requestedBudgetInr,
    max_eta_minutes: constraints.maxEtaMinutes,
    allergens_to_avoid: constraints.effectiveAllergens,
    raw_allergens_mentioned: rawAllergensMentioned,
    spice_preference: constraints.spicePreference,
    city: constraints.city,
    cuisine: constraints.cuisine,
    dish_query: constraints.dishQuery,
    restaurant_name: constraints.restaurantNameHint,
    quantity: constraints.quantity,
    meal_period: mealPeriod,
    category_hint: categoryHint,
  };

  let validatedCatalogMatches: IntentExtractionResponse["validatedCatalogMatches"] = null;
  if (params.validateAgainstCatalog && !hasBlockingConflict && !shouldAskClarification) {
    if (params.preloadedRestaurants) {
      const ranked = planRecommendations({
        restaurants: params.preloadedRestaurants,
        constraints,
        maxResults: 5,
      });
      validatedCatalogMatches = {
        restaurantCount: params.preloadedRestaurants.length,
        dishCount: params.preloadedRestaurants.reduce(
          (sum, r) => sum + r.topMatchingDishes.length,
          0,
        ),
        topRecommendations: ranked,
      };
    } else {
      const disc = await orchestrateDiscovery({
        userId: params.profile.userId,
        constraints,
        deps: params.deps,
        toolTraces: [],
      });
      const ranked = planRecommendations({
        restaurants: disc.restaurants,
        constraints,
        maxResults: 5,
      });
      validatedCatalogMatches = {
        restaurantCount: disc.restaurants.length,
        dishCount: disc.restaurants.reduce((sum, r) => sum + r.topMatchingDishes.length, 0),
        topRecommendations: ranked,
      };
    }
  }

  return {
    mode: usedMode,
    extracted,
    interpretation,
    constraints,
    safetyConflicts,
    refuseOrAlternativeRecommended: hasBlockingConflict,
    shouldAskClarification,
    clarificationQuestion: interpretation.clarificationQuestion,
    validatedCatalogMatches,
    extractedAt: new Date().toISOString(),
  };
}
