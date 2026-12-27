import { classifyDishCategory } from "@twiggy/commerce";
import {
  type CartView,
  type GenieCartContextItem,
  type GenieChatMessageInput,
  type GenieConversationState,
  type GenieExtractedConstraints,
  type GenieRecommendationCard,
  type MultiTurnFollowUpType,
  type MultiTurnResolution,
} from "@twiggy/contracts";
import { computeMaxSubtotalForBudget, resolveEffectiveAllergens } from "@twiggy/policy-engine";

export function createInitialConversationState(
  conversationId: string | null = null,
): GenieConversationState {
  return {
    conversationId,
    turnCount: 0,
    activeRestaurantId: null,
    activeRestaurantName: null,
    excludedRestaurantIds: [],
    excludedDishKeywords: [],
    lastRecommendedDishIds: [],
    lastFocusedDishId: null,
    lastFocusedDishName: null,
    activeOrderId: null,
    pendingConfirmationId: null,
    pendingRequiresHighValueConfirm: false,
    activeCartItems: [],
    carriedConstraints: {
      city: null,
      cuisine: null,
      dishQuery: null,
      requestedBudgetInr: null,
      maxEtaMinutes: null,
      minSpiceLevel: null,
      maxSpiceLevel: null,
      spicePreference: null,
      requestedAllergens: [],
    },
  };
}

const CATEGORY_HINT_KEYWORDS: ReadonlyArray<{
  re: RegExp;
  categoryMatch: RegExp;
  nameFallback: RegExp;
}> = [
  {
    re: /\b(starter|appetizer|snack|tikka|kebab|samosa|pakora|chaat|manchurian|roll|momos)\b/i,
    categoryMatch: /starter|snack|chaat|appetizer/i,
    nameFallback:
      /tikka|kebab|samosa|pakora|chaat|manchurian|65|chilli|roll|momos|fries|soup|cutlet|vada|starter/i,
  },
  {
    re: /\b(dessert|sweet|gulab\s+jamun|brownie|ice\s+cream|kheer|rasmalai|halwa)\b/i,
    categoryMatch: /dessert|sweet/i,
    nameFallback:
      /gulab|jamun|brownie|ice\s+cream|kheer|rasmalai|halwa|cake|kulfi|jalebi|laddu|payasam/i,
  },
  {
    re: /\b(drink|beverage|lassi|juice|shake|coffee|tea|chai|soda|coke|cooler)\b/i,
    categoryMatch: /beverage|drink/i,
    nameFallback: /lassi|juice|shake|coffee|tea|chai|mojito|soda|buttermilk|cooler|lime/i,
  },
  {
    re: /\b(bread|naan|roti|paratha|kulcha|chapati|phulka)\b/i,
    categoryMatch: /bread/i,
    nameFallback: /naan|roti|paratha|kulcha|chapati|phulka/i,
  },
  {
    re: /\b(biryani|pulao|rice|fried\s+rice)\b/i,
    categoryMatch: /biryani|rice/i,
    nameFallback: /biryani|pulao|rice|khichdi/i,
  },
  {
    re: /\b(main|curry|gravy|masala|dal|paneer|sabzi)\b/i,
    categoryMatch: /main|curr/i,
    nameFallback: /curry|masala|dal|paneer|korma|kadai|makhani|bhaji/i,
  },
];

/**
 * Resolves a contextual dish reference (e.g. "the starter", "paneer", "the dosa",
 * or implicit "it") against the user's active cart items.
 */
export function resolveReferencedCartItem(
  message: string,
  cartItems: readonly GenieCartContextItem[],
  lastFocusedDishId?: string | null,
): GenieCartContextItem | null {
  if (cartItems.length === 0) return null;
  const lower = message.toLowerCase();

  // 1. Explicit dish-name token match (e.g. "replace paneer" -> "Paneer Butter Masala")
  const words = lower
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (w) =>
        w.length >= 3 &&
        ![
          "remove",
          "delete",
          "drop",
          "replace",
          "swap",
          "switch",
          "out",
          "the",
          "dish",
          "item",
          "from",
          "cart",
          "please",
          "make",
          "two",
          "three",
          "with",
          "something",
          "else",
          "instead",
        ].includes(w),
    );

  for (const w of words) {
    const exactMatch = cartItems.find((it) => it.dishName.toLowerCase().includes(w));
    if (exactMatch) return exactMatch;
  }

  // 2. Category / semantic role match (e.g. "remove the starter" -> "Paneer Tikka" or "Veg Manchurian")
  for (const spec of CATEGORY_HINT_KEYWORDS) {
    if (!spec.re.test(lower)) continue;
    const byCat = cartItems.find((it) => {
      const cat = it.category ?? classifyDishCategory(it.dishName);
      return spec.categoryMatch.test(cat) || spec.nameFallback.test(it.dishName);
    });
    if (byCat) return byCat;
  }

  // 3. Implicit anaphora ("make it two", "double it", "remove it") -> last focused or most recent item
  if (lastFocusedDishId) {
    const focused = cartItems.find((it) => it.dishId === lastFocusedDishId);
    if (focused) return focused;
  }
  return cartItems[cartItems.length - 1] ?? null;
}

/**
 * Extracts the ingredient or dish term being replaced in phrases like
 * "Replace paneer", "Swap the paneer dish", or "Change biryani to something else".
 */
export function extractReplacedTerm(
  message: string,
  matchedItem?: GenieCartContextItem | null,
): string | null {
  const m = message.match(
    /\b(?:replace|swap|switch\s+out|change)\s+(?:the\s+)?([a-z][a-z\s]{2,28}?)(?:\s+(?:with|for|to|dish|item|please)|[.!?]|$)/i,
  );
  if (m?.[1]) {
    const term = m[1].trim().toLowerCase();
    if (term && term !== "it" && term !== "this" && term !== "that") {
      return term;
    }
  }
  if (matchedItem) {
    const token = matchedItem.dishName
      .toLowerCase()
      .split(/\s+/)
      .find((w) => w.length >= 4);
    return token ?? matchedItem.dishName.toLowerCase();
  }
  return null;
}

/**
 * Step 8.4 — Multi-Turn Reference & Working-Memory Resolver.
 * Resolves all 7 mandatory roadmap multi-turn behaviors using conversation state & history:
 *   1. "Make it two"             -> UPDATE_QUANTITY
 *   2. "Remove the starter"      -> REMOVE_CATEGORY_OR_DISH
 *   3. "Replace paneer"          -> REPLACE_DISH
 *   4. "Something less spicy"    -> ADJUST_SPICE
 *   5. "Find another restaurant" -> CHANGE_RESTAURANT
 *   6. "Keep it under ₹300"      -> REVALIDATE_BUDGET
 *   7. "Track my order"          -> TRACK_ACTIVE_ORDER
 */
export function resolveMultiTurnContext(params: {
  message: string;
  currentConstraints: GenieExtractedConstraints;
  state?: GenieConversationState | null;
  history?: readonly GenieChatMessageInput[];
  explicitActiveOrderId?: string;
  explicitLastRecommendedDishId?: string;
}): {
  resolution: MultiTurnResolution;
  mergedConstraints: GenieExtractedConstraints;
} {
  const state = params.state ?? createInitialConversationState();
  const lower = params.message.trim().toLowerCase();
  const c = params.currentConstraints;
  const carried = state.carriedConstraints;

  const hasPriorTurn =
    state.turnCount > 0 ||
    state.activeCartItems.length > 0 ||
    Boolean(state.activeRestaurantId) ||
    Boolean(state.lastFocusedDishId) ||
    Boolean(params.explicitLastRecommendedDishId) ||
    Boolean(state.activeOrderId) ||
    Boolean(params.explicitActiveOrderId) ||
    (params.history?.length ?? 0) > 0;

  // Merge allergens monotonically (saved profile ∪ carried turn allergens ∪ current turn allergens)
  const mergedAllergens = resolveEffectiveAllergens(
    c.effectiveAllergens,
    carried.requestedAllergens ?? [],
  ).effectiveAllergens;

  // Carry forward prior soft constraints when the current turn is a short follow-up
  const mergedConstraints: GenieExtractedConstraints = {
    ...c,
    city: c.city,
    effectiveAllergens: mergedAllergens,
    requestedAllergens: resolveEffectiveAllergens(
      c.requestedAllergens,
      carried.requestedAllergens ?? [],
    ).effectiveAllergens,
    cuisine: c.cuisine ?? (hasPriorTurn ? (carried.cuisine ?? null) : null),
    dishQuery: c.dishQuery ?? (hasPriorTurn ? (carried.dishQuery ?? null) : null),
    requestedBudgetInr:
      c.requestedBudgetInr ?? (hasPriorTurn ? (carried.requestedBudgetInr ?? null) : null),
    maxEtaMinutes: c.maxEtaMinutes ?? (hasPriorTurn ? (carried.maxEtaMinutes ?? null) : null),
    minSpiceLevel: c.minSpiceLevel,
    maxSpiceLevel: c.maxSpiceLevel,
    spicePreference: c.spicePreference,
  };

  if (
    mergedConstraints.requestedBudgetInr !== null &&
    mergedConstraints.maxDishSubtotalForBudgetInr === null
  ) {
    mergedConstraints.maxDishSubtotalForBudgetInr = computeMaxSubtotalForBudget(
      mergedConstraints.requestedBudgetInr,
    ).maxAllowedSubtotalInr;
  }

  let followUpType: MultiTurnFollowUpType = "NONE";
  let resolvedTargetDishId: string | null = null;
  let resolvedTargetDishName: string | null = null;
  let resolvedQuantity: number | null = c.quantity;
  const excludedRestaurantIds = [...state.excludedRestaurantIds];
  const excludedDishKeywords = [...state.excludedDishKeywords];
  const resolvedOrderId = params.explicitActiveOrderId ?? state.activeOrderId ?? null;
  let explanation = "Processed as standalone or fresh turn.";

  // ── Pattern 7: "Track my order" ────────────────────────────────────────────
  if (/\b(track|status|where\s+is\s+my\s+order|order\s+status|kahan\s+pahuncha)\b/i.test(lower)) {
    followUpType = "TRACK_ACTIVE_ORDER";
    explanation = resolvedOrderId
      ? `Resolved "track my order" to active conversation orderId=${resolvedOrderId}.`
      : "Track order requested without an active orderId in session memory.";
  }
  // ── Pattern 6: "Keep it under ₹300" (Budget revalidation on active cart) ──
  else if (
    /\b(keep\s+it\s+under|stay\s+under|within\s+budget|under\s+(?:₹|rs\.?)?\s*\d{2,5}\s*only|revalidate\s+budget)\b/i.test(
      lower,
    ) &&
    (state.activeCartItems.length > 0 || hasPriorTurn)
  ) {
    followUpType = "REVALIDATE_BUDGET";
    explanation = `Revalidating active cart total against requested budget ceiling ₹${mergedConstraints.requestedBudgetInr ?? mergedConstraints.defaultBudgetInr}.`;
  }
  // ── Pattern 5: "Find another restaurant" ───────────────────────────────────
  else if (
    /\b(another\s+restaurant|different\s+restaurant|other\s+restaurant|switch\s+restaurant|change\s+restaurant|somewhere\s+else|koi\s+aur\s+restaurant)\b/i.test(
      lower,
    )
  ) {
    followUpType = "CHANGE_RESTAURANT";
    if (state.activeRestaurantId && !excludedRestaurantIds.includes(state.activeRestaurantId)) {
      excludedRestaurantIds.push(state.activeRestaurantId);
    }
    // Clear stale restaurant hint so discovery searches other restaurants cleanly
    mergedConstraints.restaurantNameHint = null;
    // Preserve prior spice preference if not changed
    if (!mergedConstraints.spicePreference && carried.spicePreference) {
      mergedConstraints.spicePreference = carried.spicePreference;
      mergedConstraints.minSpiceLevel = carried.minSpiceLevel ?? null;
      mergedConstraints.maxSpiceLevel = carried.maxSpiceLevel ?? null;
    }
    explanation = `Excluding previous restaurant(s) [${excludedRestaurantIds.join(", ") || "none"}] and searching alternative open restaurants in ${mergedConstraints.city}.`;
  }
  // ── Pattern 4: "Something less spicy" / "more spicy" ───────────────────────
  else if (
    /\b(less\s+spicy|milder|not\s+(?:too|so)\s+spicy|kam\s+teekha|lower\s+spice|more\s+spicy|spicier|zyada\s+teekha)\b/i.test(
      lower,
    )
  ) {
    followUpType = "ADJUST_SPICE";
    const wantsLess =
      /\b(less\s+spicy|milder|not\s+(?:too|so)\s+spicy|kam\s+teekha|lower\s+spice)\b/i.test(lower);
    if (wantsLess) {
      const prevMax = carried.minSpiceLevel ?? carried.maxSpiceLevel ?? 3;
      const loweredMax = Math.max(1, Math.min(2, prevMax - 1));
      mergedConstraints.spicePreference = "mild";
      mergedConstraints.minSpiceLevel = null;
      mergedConstraints.maxSpiceLevel = loweredMax;
      explanation = `Adjusted spice preference to mild (maxSpiceLevel=${loweredMax}) while preserving prior turn constraints.`;
    } else {
      mergedConstraints.spicePreference = "spicy";
      mergedConstraints.minSpiceLevel = 4;
      mergedConstraints.maxSpiceLevel = null;
      explanation =
        "Adjusted spice preference to spicy (minSpiceLevel=4) while preserving prior turn constraints.";
    }
  }
  // ── Pattern 3: "Replace paneer" ────────────────────────────────────────────
  else if (/\b(replace|swap|switch\s+out|instead\s+of)\b/i.test(lower)) {
    followUpType = "REPLACE_DISH";
    const matched = resolveReferencedCartItem(
      params.message,
      state.activeCartItems,
      state.lastFocusedDishId ?? params.explicitLastRecommendedDishId,
    );
    if (matched) {
      resolvedTargetDishId = matched.dishId;
      resolvedTargetDishName = matched.dishName;
    }
    const replacedTerm = extractReplacedTerm(params.message, matched);
    if (replacedTerm && !excludedDishKeywords.includes(replacedTerm)) {
      excludedDishKeywords.push(replacedTerm);
    }
    // Clear replaced term from dishQuery so discovery returns genuine alternatives
    if (
      replacedTerm &&
      mergedConstraints.dishQuery &&
      mergedConstraints.dishQuery.toLowerCase().includes(replacedTerm)
    ) {
      mergedConstraints.dishQuery = null;
    }
    explanation = `Searching replacement for "${replacedTerm ?? resolvedTargetDishName ?? "previous dish"}" while keeping diet=${mergedConstraints.effectiveDiet} and allergens=[${mergedConstraints.effectiveAllergens.join(",")}].`;
  }
  // ── Pattern 2: "Remove the starter" ────────────────────────────────────────
  else if (/\b(remove|delete|drop|take\s+off|hata\s+do)\b/i.test(lower)) {
    followUpType = "REMOVE_CATEGORY_OR_DISH";
    const matched = resolveReferencedCartItem(
      params.message,
      state.activeCartItems,
      state.lastFocusedDishId ?? params.explicitLastRecommendedDishId,
    );
    if (matched) {
      resolvedTargetDishId = matched.dishId;
      resolvedTargetDishName = matched.dishName;
      resolvedQuantity = 0;
      explanation = `Resolved removal reference to cart item "${matched.dishName}" (${matched.dishId}).`;
    } else {
      explanation = "No matching item found in active cart for removal.";
    }
  }
  // ── Pattern 1: "Make it two" ───────────────────────────────────────────────
  else if (
    /\b(make\s+it|change\s+quantity|set\s+quantity|increase|double\s+it|do\s+kar\s+do)\b/i.test(
      lower,
    ) &&
    hasPriorTurn
  ) {
    followUpType = "UPDATE_QUANTITY";
    const matched = resolveReferencedCartItem(
      params.message,
      state.activeCartItems,
      state.lastFocusedDishId ?? params.explicitLastRecommendedDishId,
    );
    if (matched) {
      resolvedTargetDishId = matched.dishId;
      resolvedTargetDishName = matched.dishName;
      resolvedQuantity = /\bdouble\s+it\b/i.test(lower)
        ? Math.min(25, matched.quantity * 2)
        : (c.quantity ?? 2);
      explanation = `Resolved quantity update to "${matched.dishName}" (${matched.dishId}) -> qty=${resolvedQuantity}.`;
    } else if (state.lastFocusedDishId ?? params.explicitLastRecommendedDishId) {
      resolvedTargetDishId =
        state.lastFocusedDishId ?? params.explicitLastRecommendedDishId ?? null;
      resolvedTargetDishName = state.lastFocusedDishName;
      resolvedQuantity = c.quantity ?? 2;
      explanation = `Resolved quantity update to last recommended dish (${resolvedTargetDishId}) -> qty=${resolvedQuantity}.`;
    }
  }

  return {
    resolution: {
      followUpType,
      resolvedFromPreviousTurn: followUpType !== "NONE" && hasPriorTurn,
      resolvedTargetDishId,
      resolvedTargetDishName,
      resolvedQuantity,
      excludedRestaurantIds,
      excludedDishKeywords,
      resolvedOrderId,
      explanation,
    },
    mergedConstraints,
  };
}

/**
 * Pure state reducer returning the next turn's `GenieConversationState`.
 */
export function updateConversationState(params: {
  previous?: GenieConversationState | null;
  conversationId?: string | null;
  constraints: GenieExtractedConstraints;
  resolution: MultiTurnResolution;
  recommendations: readonly GenieRecommendationCard[];
  cart?: CartView | null;
  preview?: { confirmationId: string; requiresHighValueConfirm: boolean } | null;
  order?: { id: string; status: string } | null;
}): GenieConversationState {
  const prev = params.previous ?? createInitialConversationState(params.conversationId ?? null);

  let activeCartItems = prev.activeCartItems;
  let activeRestaurantId = prev.activeRestaurantId;
  let activeRestaurantName = prev.activeRestaurantName;
  let lastFocusedDishId = prev.lastFocusedDishId;
  let lastFocusedDishName = prev.lastFocusedDishName;

  if (params.cart) {
    activeCartItems = params.cart.items.map((it) => ({
      dishId: it.dishId,
      dishName: it.dishName,
      category: classifyDishCategory(it.dishName),
      quantity: it.quantity,
      unitPrice: it.unitPrice,
    }));
    activeRestaurantId = params.cart.restaurant?.id ?? null;
    activeRestaurantName = params.cart.restaurant?.name ?? null;
    const latestItem = activeCartItems[activeCartItems.length - 1];
    if (latestItem) {
      lastFocusedDishId = latestItem.dishId;
      lastFocusedDishName = latestItem.dishName;
    } else {
      lastFocusedDishId = null;
      lastFocusedDishName = null;
    }
  } else if (params.recommendations.length > 0) {
    const top = params.recommendations[0]!;
    activeRestaurantId = top.restaurantId;
    activeRestaurantName = top.restaurantName;
    lastFocusedDishId = top.dishId;
    lastFocusedDishName = top.dishName;
  }

  const lastRecommendedDishIds =
    params.recommendations.length > 0
      ? params.recommendations.map((r) => r.dishId)
      : prev.lastRecommendedDishIds;

  const activeOrderId = params.order?.id ?? prev.activeOrderId;

  // Pending confirmation clears once order is placed or cart is mutated
  let pendingConfirmationId = prev.pendingConfirmationId;
  let pendingRequiresHighValueConfirm = prev.pendingRequiresHighValueConfirm;
  if (params.preview) {
    pendingConfirmationId = params.preview.confirmationId;
    pendingRequiresHighValueConfirm = params.preview.requiresHighValueConfirm;
  } else if (params.order || params.cart) {
    pendingConfirmationId = null;
    pendingRequiresHighValueConfirm = false;
  }

  return {
    conversationId: params.conversationId ?? prev.conversationId,
    turnCount: prev.turnCount + 1,
    activeRestaurantId,
    activeRestaurantName,
    excludedRestaurantIds: params.resolution.excludedRestaurantIds,
    excludedDishKeywords: params.resolution.excludedDishKeywords,
    lastRecommendedDishIds,
    lastFocusedDishId,
    lastFocusedDishName,
    activeOrderId,
    pendingConfirmationId,
    pendingRequiresHighValueConfirm,
    activeCartItems,
    carriedConstraints: {
      city: params.constraints.city,
      cuisine: params.constraints.cuisine,
      dishQuery: params.constraints.dishQuery,
      requestedBudgetInr: params.constraints.requestedBudgetInr,
      maxEtaMinutes: params.constraints.maxEtaMinutes,
      minSpiceLevel: params.constraints.minSpiceLevel,
      maxSpiceLevel: params.constraints.maxSpiceLevel,
      spicePreference: params.constraints.spicePreference,
      requestedAllergens: params.constraints.requestedAllergens,
    },
  };
}
