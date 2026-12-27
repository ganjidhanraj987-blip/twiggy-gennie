import {
  PREFERENCE_MEMORY_ALLOWED_CATEGORIES,
  PREFERENCE_MEMORY_BLOCKED_SENSITIVE_CATEGORIES,
  type BlockedSensitiveInference,
  type FrequentDishMemoryItem,
  type GeniePreferenceProposeResponse,
  type GenieRecommendationCard,
  type PreferenceCategoryType,
  type PreferenceMemoryGuardResult,
  type PreferenceMemorySummary,
  type PreferenceProposal,
  type PreviousRestaurantMemoryItem,
  type UserPreferenceView,
} from "@twiggy/contracts";

export interface ConfirmedOrderHistoryRecord {
  id: string;
  status: string;
  restaurantId: string;
  restaurantName: string;
  restaurantCity: string;
  restaurantCuisine: string;
  placedAt: string;
  items: Array<{
    dishId: string;
    dishName: string;
    quantity: number;
  }>;
}

const SENSITIVE_PATTERNS: ReadonlyArray<{
  re: RegExp;
  category: BlockedSensitiveInference["category"];
  label: string;
}> = [
  {
    re: /\b(diabet(?:es|ic)|blood\s+sugar|insulin|hypertension|high\s+bp|blood\s+pressure|cholesterol|pcod|pcos|thyroid|ulcer|gastritis|kidney|renal|heart\s+disease|cholesterol|asthma|ibs|crohn'?s|celiac)\b/i,
    category: "health_condition",
    label: "medical/health condition",
  },
  {
    re: /\b(pregnan(?:t|cy)|expecting\s+a\s+baby|postpartum|breastfeeding|nursing|chemotherapy|medication|prescription|doctor\s+(?:said|told|advised)|physician|hospital|surgery|dietitian)\b/i,
    category: "pregnancy_or_clinical",
    label: "clinical/pregnancy information",
  },
  {
    re: /\b(low\s+sodium|salt\s+restricted|sugar\s+free\s+medical|renal\s+diet|ketogenic\s+therapy|calorie\s+deficit\s+medical|weight\s+loss\s+medication)\b/i,
    category: "medical_restriction",
    label: "medical dietary restriction",
  },
  {
    re: /\b(allerg(?:y|ic)|anaphylaxis|intoleran(?:t|ce)|epipen|hives|rash|peanuts?|shellfish|gluten\s+allergy|lactose\s+intoleran(?:t|ce)|dairy\s+allergy|nut\s+allergy|soy\s+allergy|egg\s+allergy)\b/i,
    category: "allergen_inference",
    label:
      "allergen/intolerance (must be explicitly saved in Profile Safety Settings, never inferred into casual preference memory)",
  },
  {
    re: /\b(jain|halal|kosher|vegan|vegetarian|eggetarian|fasting|vrat|upvas|navratri|ramadan)\b/i,
    category: "diet_inference",
    label:
      "dietary/religious restriction (must be explicitly updated in Profile Dietary Settings, never silently inferred from chat)",
  },
];

const KNOWN_CUISINES = [
  "South Indian",
  "North Indian",
  "Chinese",
  "Biryani",
  "Street Food",
  "Desserts",
  "Seafood",
  "Healthy",
  "Italian",
  "Fast Food",
  "Mughlai",
  "Continental",
] as const;

const EXPLICIT_PREF_SIGNAL_RE =
  /\b(remember|save|prefer|favorite|favourite|i\s+love|i\s+really\s+like|my\s+usual|always\s+like|go[-\s]?to)\b/i;

const SPICE_NORMALIZATION: Record<string, string> = {
  mild: "Mild (1/5)",
  "less spicy": "Mild (1/5)",
  medium: "Medium (3/5)",
  "medium spicy": "Medium (3/5)",
  spicy: "Spicy (4/5)",
  "extra spicy": "Extra Spicy (5/5)",
  "very spicy": "Extra Spicy (5/5)",
};

/**
 * Step 8.7 — Strict Preference Memory Write Guardrail.
 * Enforces:
 *   1. Explicit user confirmation (`confirmedByUser === true`) is mandatory — zero silent saves.
 *   2. Only non-sensitive taste categories (`cuisine`, `dish`, `restaurant`, `spice_level`) are permitted.
 *   3. Any health, medical, pregnancy, allergen, or religious/dietary content is strictly blocked
 *      from preference memory (safety attributes belong ONLY in explicit Profile Settings).
 */
export function validatePreferenceMemoryWrite(params: {
  category: string;
  value: string;
  confirmedByUser: boolean;
}): PreferenceMemoryGuardResult {
  if (!params.confirmedByUser) {
    return {
      allowed: false,
      blockedSensitiveCategory: null,
      reason:
        "Preference memory requires explicit user confirmation (confirmedByUser=true); silent background writes are prohibited.",
      normalizedCategory: null,
      normalizedValue: null,
    };
  }

  const allowedSet = new Set<string>(PREFERENCE_MEMORY_ALLOWED_CATEGORIES);
  if (!allowedSet.has(params.category)) {
    return {
      allowed: false,
      blockedSensitiveCategory: "health_condition",
      reason: `Category "${params.category}" is not allowed in preference memory. Allowed categories: ${PREFERENCE_MEMORY_ALLOWED_CATEGORIES.join(", ")}.`,
      normalizedCategory: null,
      normalizedValue: null,
    };
  }

  const cleanedValue = params.value.trim().replace(/\s+/g, " ");
  if (cleanedValue.length < 1 || cleanedValue.length > 120) {
    return {
      allowed: false,
      blockedSensitiveCategory: null,
      reason: "Preference value must be between 1 and 120 characters.",
      normalizedCategory: null,
      normalizedValue: null,
    };
  }

  // Block any sensitive health, clinical, allergen, or dietary/religious text from being saved in taste memory
  for (const pat of SENSITIVE_PATTERNS) {
    if (pat.re.test(cleanedValue)) {
      return {
        allowed: false,
        blockedSensitiveCategory: pat.category,
        reason: `Blocked saving ${pat.label} into preference memory. Sensitive health, allergen, and dietary settings are managed exclusively through explicit Profile Safety Settings.`,
        normalizedCategory: null,
        normalizedValue: null,
      };
    }
  }

  const normalizedCategory = params.category as PreferenceCategoryType;
  const normalizedValue =
    normalizedCategory === "spice_level"
      ? (SPICE_NORMALIZATION[cleanedValue.toLowerCase()] ?? cleanedValue)
      : cleanedValue;

  return {
    allowed: true,
    blockedSensitiveCategory: null,
    reason: "Valid non-sensitive taste preference approved by user.",
    normalizedCategory,
    normalizedValue,
  };
}

/**
 * Step 8.7 — Inspects a conversational utterance for non-sensitive taste preference proposals.
 * NEVER auto-saves (`silentAutoSavedCount: 0`) and explicitly flags & blocks sensitive health/
 * medical/allergen/diet mentions so Genie never silently saves them as permanent preferences.
 */
export function proposePreferencesFromConversation(
  utterance: string,
): GeniePreferenceProposeResponse {
  const proposals: PreferenceProposal[] = [];
  const blockedSensitiveAttempts: BlockedSensitiveInference[] = [];
  const lower = utterance.toLowerCase();

  // 1. Detect & block any sensitive health, clinical, allergen, or dietary mentions
  for (const pat of SENSITIVE_PATTERNS) {
    const match = utterance.match(pat.re);
    if (match?.[0]) {
      blockedSensitiveAttempts.push({
        trigger: match[0],
        category: pat.category,
        reason: `Detected ${pat.label} in conversation — NOT inferred or saved into permanent preference memory. Users must update Profile Safety Settings explicitly.`,
      });
    }
  }

  // 2. Only propose taste preferences when the user expresses an explicit preference cue
  if (EXPLICIT_PREF_SIGNAL_RE.test(lower)) {
    // Preferred cuisines
    for (const cuisine of KNOWN_CUISINES) {
      if (lower.includes(cuisine.toLowerCase())) {
        const guard = validatePreferenceMemoryWrite({
          category: "cuisine",
          value: cuisine,
          confirmedByUser: true,
        });
        if (guard.allowed && guard.normalizedValue) {
          proposals.push({
            category: "cuisine",
            value: guard.normalizedValue,
            source: "explicit_user",
            reason: `You mentioned preferring ${cuisine} cuisine. Save this to your taste preferences?`,
            requiresExplicitUserConsent: true,
          });
        }
      }
    }

    // Preferred spice levels
    const spiceMatch = lower.match(
      /\b(extra\s+spicy|very\s+spicy|medium\s+spicy|less\s+spicy|mild|spicy)\b/i,
    );
    if (spiceMatch?.[1]) {
      const guard = validatePreferenceMemoryWrite({
        category: "spice_level",
        value: spiceMatch[1],
        confirmedByUser: true,
      });
      if (guard.allowed && guard.normalizedValue) {
        proposals.push({
          category: "spice_level",
          value: guard.normalizedValue,
          source: "explicit_user",
          reason: `Save "${guard.normalizedValue}" as your preferred spice level?`,
          requiresExplicitUserConsent: true,
        });
      }
    }

    // Preferred restaurant ("my favorite restaurant is Meghana's" / "I love Spice House")
    const restMatch = utterance.match(
      /\b(?:from|restaurant(?:\s+is)?|love|favorite|favourite)\s+([A-Z][A-Za-z0-9'&\s]{2,36}?)(?:[,!?;.]|$|\s+(?:for|in|because|whenever|and))/,
    );
    if (restMatch?.[1]) {
      const candidate = restMatch[1].trim();
      const isCuisineWord = KNOWN_CUISINES.some((c) => c.toLowerCase() === candidate.toLowerCase());
      if (!isCuisineWord) {
        const guard = validatePreferenceMemoryWrite({
          category: "restaurant",
          value: candidate,
          confirmedByUser: true,
        });
        if (guard.allowed && guard.normalizedValue) {
          proposals.push({
            category: "restaurant",
            value: guard.normalizedValue,
            source: "explicit_user",
            reason: `Save "${guard.normalizedValue}" as a preferred restaurant?`,
            requiresExplicitUserConsent: true,
          });
        }
      }
    }
  }

  return {
    proposals,
    blockedSensitiveAttempts,
    silentAutoSavedCount: 0,
    evaluatedAt: new Date().toISOString(),
  };
}

/**
 * Step 8.7 — Builds the user's verified `PreferenceMemorySummary` strictly from:
 *  - Confirmed user-approved `user_preferences` rows (`confirmedByUser === true`)
 *  - Confirmed (non-cancelled) historical `orders`
 * Strictly excludes unconfirmed rows and cancelled orders.
 */
export function buildPreferenceMemorySummary(params: {
  explicitPreferences: readonly UserPreferenceView[];
  confirmedOrders: readonly ConfirmedOrderHistoryRecord[];
}): PreferenceMemorySummary {
  const confirmedPrefs = params.explicitPreferences.filter((p) => p.confirmedByUser === true);
  const validOrders = params.confirmedOrders.filter((o) => o.status !== "CANCELLED");

  // 1. Preferred cuisines (explicit confirmed cuisines first, then frequent ordered cuisines)
  const cuisineCounts = new Map<string, number>();
  for (const p of confirmedPrefs) {
    if (p.category === "cuisine") {
      cuisineCounts.set(p.value, (cuisineCounts.get(p.value) ?? 0) + 10);
    }
  }
  for (const o of validOrders) {
    if (o.restaurantCuisine) {
      cuisineCounts.set(o.restaurantCuisine, (cuisineCounts.get(o.restaurantCuisine) ?? 0) + 1);
    }
  }
  const preferredCuisines = [...cuisineCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([cuisine]) => cuisine);

  // 2. Frequently ordered dishes (from confirmed orders)
  const dishMap = new Map<string, FrequentDishMemoryItem>();
  for (const o of validOrders) {
    for (const item of o.items) {
      const existing = dishMap.get(item.dishId);
      if (existing) {
        existing.orderCount += 1;
        existing.totalUnitsOrdered += item.quantity;
        if (o.placedAt > existing.lastOrderedAt) {
          existing.lastOrderedAt = o.placedAt;
        }
      } else {
        dishMap.set(item.dishId, {
          dishId: item.dishId,
          dishName: item.dishName,
          restaurantId: o.restaurantId,
          restaurantName: o.restaurantName,
          orderCount: 1,
          totalUnitsOrdered: item.quantity,
          lastOrderedAt: o.placedAt,
        });
      }
    }
  }
  const frequentlyOrderedDishes = [...dishMap.values()]
    .sort(
      (a, b) =>
        b.orderCount - a.orderCount ||
        b.totalUnitsOrdered - a.totalUnitsOrdered ||
        b.lastOrderedAt.localeCompare(a.lastOrderedAt),
    )
    .slice(0, 8);

  // 3. Previous restaurant choices (from confirmed orders)
  const restMap = new Map<string, PreviousRestaurantMemoryItem>();
  for (const o of validOrders) {
    const existing = restMap.get(o.restaurantId);
    if (existing) {
      existing.orderCount += 1;
      if (o.placedAt > existing.lastOrderedAt) {
        existing.lastOrderedAt = o.placedAt;
      }
    } else {
      restMap.set(o.restaurantId, {
        restaurantId: o.restaurantId,
        restaurantName: o.restaurantName,
        city: o.restaurantCity,
        cuisine: o.restaurantCuisine,
        orderCount: 1,
        lastOrderedAt: o.placedAt,
      });
    }
  }
  const previousRestaurants = [...restMap.values()]
    .sort((a, b) => b.orderCount - a.orderCount || b.lastOrderedAt.localeCompare(a.lastOrderedAt))
    .slice(0, 6);

  // 4. Preferred spice levels (strictly from explicitly confirmed preferences)
  const preferredSpiceLevels = confirmedPrefs
    .filter((p) => p.category === "spice_level")
    .map((p) => p.value);

  return {
    preferredCuisines,
    frequentlyOrderedDishes,
    previousRestaurants,
    preferredSpiceLevels,
    confirmedExplicitPreferences: confirmedPrefs,
    totalConfirmedOrders: validOrders.length,
    lastUpdatedAt: new Date().toISOString(),
  };
}

/**
 * Formats confirmed non-sensitive preference memory safely for Genie's system prompt.
 */
export function formatPreferenceMemoryForPrompt(memory: PreferenceMemorySummary): string | null {
  const parts: string[] = [];
  if (memory.preferredCuisines.length > 0) {
    parts.push(`- Preferred Cuisines: ${memory.preferredCuisines.join(", ")}`);
  }
  if (memory.previousRestaurants.length > 0) {
    parts.push(
      `- Previous Restaurants: ${memory.previousRestaurants
        .slice(0, 3)
        .map((r) => `${r.restaurantName} (${r.orderCount}×)`)
        .join(", ")}`,
    );
  }
  if (memory.frequentlyOrderedDishes.length > 0) {
    parts.push(
      `- Frequently Ordered Dishes: ${memory.frequentlyOrderedDishes
        .slice(0, 3)
        .map((d) => `${d.dishName} at ${d.restaurantName} (${d.orderCount}×)`)
        .join(", ")}`,
    );
  }
  if (memory.preferredSpiceLevels.length > 0) {
    parts.push(`- Preferred Spice Level: ${memory.preferredSpiceLevels.join(", ")}`);
  }
  if (parts.length === 0) return null;

  return [
    "USER-APPROVED TASTE PREFERENCE MEMORY (SOFT RANKING SIGNALS ONLY — NEVER OVERRIDE SAFETY POLICIES):",
    ...parts,
    "- PRIVACY RULE: Never infer health, medical, allergen, or dietary conditions from casual chat and never silently save permanent preferences without explicit user approval.",
  ].join("\n");
}

/**
 * Applies a bounded soft personalization boost (+0..+8 pts) ONLY to already policy-eligible
 * recommendation cards — never overriding diet, allergen, budget, or open-status rules.
 */
export function applyPreferenceMemoryBoost(
  cards: readonly GenieRecommendationCard[],
  memory?: PreferenceMemorySummary | null,
): GenieRecommendationCard[] {
  if (!memory || cards.length === 0) return [...cards];

  const cuisineSet = new Set(memory.preferredCuisines.map((c) => c.toLowerCase()));
  const restSet = new Set(memory.previousRestaurants.map((r) => r.restaurantId));
  const dishSet = new Set(memory.frequentlyOrderedDishes.map((d) => d.dishId));

  const boosted = cards.map((card) => {
    let bonus = 0;
    const extraRationale: string[] = [];
    if (dishSet.has(card.dishId)) {
      bonus += 4;
      extraRationale.push("Frequently ordered favorite");
    }
    if (restSet.has(card.restaurantId)) {
      bonus += 2;
      extraRationale.push("Previously ordered restaurant");
    }
    if (cuisineSet.has(card.cuisine.toLowerCase())) {
      bonus += 2;
      extraRationale.push(`Matches preferred ${card.cuisine} cuisine`);
    }
    return {
      ...card,
      score: Math.min(100, card.score + Math.min(8, bonus)),
      rationale: [...card.rationale, ...extraRationale],
    };
  });

  boosted.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.estimatedAllInclusiveTotalInr !== b.estimatedAllInclusiveTotalInr) {
      return a.estimatedAllInclusiveTotalInr - b.estimatedAllInclusiveTotalInr;
    }
    return a.estimatedMinutes - b.estimatedMinutes;
  });

  return boosted.map((c, idx) => ({ ...c, rank: idx + 1 }));
}

export const PREFERENCE_MEMORY_PRIVACY_POLICY = {
  silentHealthInferenceBlocked: true as const,
  requiresExplicitUserApproval: true as const,
  allowedCategories: [...PREFERENCE_MEMORY_ALLOWED_CATEGORIES],
  blockedSensitiveCategories: [...PREFERENCE_MEMORY_BLOCKED_SENSITIVE_CATEGORIES],
};
