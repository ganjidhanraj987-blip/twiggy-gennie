import {
  DATASET_CITIES,
  type DatasetCity,
  type DietType,
  type GenieExtractedConstraints,
} from "@twiggy/contracts";
import {
  computeMaxSubtotalForBudget,
  resolveEffectiveAllergens,
  resolveEffectiveDiet,
} from "@twiggy/policy-engine";
import { normalizeAllergens } from "@twiggy/shared";
import { normalizeMultilingualFoodQuery } from "./multilingualNormalizer";
import type { GenieUserSafetyProfile } from "./types";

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

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  paanch: 5,
};

const ALLERGEN_PATTERNS: Array<{ re: RegExp; canonical: string }> = [
  {
    re: /(?:no|without|avoid|allergic\s+to|free\s+of|avoiding|bina|mat\s+dalna)\s+(?:any\s+)?(peanuts?|groundnuts?|moongfali|mungfali|shengdana)/i,
    canonical: "peanut",
  },
  { re: /(peanut)[-\s]?free/i, canonical: "peanut" },
  {
    re: /(?:no|without|avoid|allergic\s+to|free\s+of|bina)\s+(?:any\s+)?(tree\s*nuts?|nuts?|cashews?|kaju|almonds?|badam|pista|walnuts?)/i,
    canonical: "tree_nut",
  },
  { re: /(tree[-\s]?nut|nut)[-\s]?free/i, canonical: "tree_nut" },
  {
    re: /(?:no|without|avoid|allergic\s+to|free\s+of|bina)\s+(?:any\s+)?(dairy|milk|lactose|cheese|paneer|ghee|butter|curd|dahi|doodh)/i,
    canonical: "dairy",
  },
  { re: /(dairy|lactose)[-\s]?free/i, canonical: "dairy" },
  {
    re: /(?:no|without|avoid|allergic\s+to|free\s+of|bina)\s+(?:any\s+)?(gluten|wheat|maida|atta)/i,
    canonical: "gluten",
  },
  { re: /(gluten)[-\s]?free/i, canonical: "gluten" },
  {
    re: /(?:no|without|avoid|allergic\s+to|free\s+of|bina)\s+(?:any\s+)?(soy|soya|soybeans?|tofu)/i,
    canonical: "soy",
  },
  { re: /(soy|soya)[-\s]?free/i, canonical: "soy" },
  {
    re: /(?:no|without|avoid|allergic\s+to|free\s+of|bina)\s+(?:any\s+)?(eggs?|anda)/i,
    canonical: "egg",
  },
  { re: /(egg)[-\s]?free|(eggless)/i, canonical: "egg" },
  {
    re: /(?:no|without|avoid|allergic\s+to|free\s+of|bina)\s+(?:any\s+)?(shellfish|prawns?|shrimp|crab|lobster|jhinga)/i,
    canonical: "shellfish",
  },
  { re: /(shellfish)[-\s]?free/i, canonical: "shellfish" },
];

const DISH_KEYWORDS = [
  "biryani",
  "dosa",
  "idli",
  "paneer",
  "dal",
  "pulao",
  "fried rice",
  "noodles",
  "manchurian",
  "curry",
  "prawn",
  "chicken",
  "egg",
  "dessert",
  "gulab jamun",
  "brownie",
  "ice cream",
  "chaat",
  "samosa",
  "thali",
  "roti",
  "naan",
  "paratha",
  "kathi roll",
  "burger",
  "pizza",
  "pasta",
  "soup",
  "salad",
] as const;

/**
 * Component 2 — Constraint Extractor (Step 8.2 + Step 8.3 English/Hinglish hardening).
 * Extracts structured ordering constraints from natural language and merges them
 * monotonically with the user's saved safety profile:
 *   - Diet uses `resolveEffectiveDiet()` (never relaxes saved profile)
 *   - Allergens use `resolveEffectiveAllergens()` (profile ∪ request)
 *   - Budget calculates all-inclusive dish subtotal headroom via `computeMaxSubtotalForBudget()`
 */
export function extractOrderConstraints(
  rawMessage: string,
  profile: GenieUserSafetyProfile,
): GenieExtractedConstraints {
  const multilingual = normalizeMultilingualFoodQuery(rawMessage);
  const message = multilingual.normalizedText;
  const lower = message.toLowerCase();

  // 1. City (defaults to saved profile city)
  let city: DatasetCity = profile.city;
  for (const c of DATASET_CITIES) {
    if (lower.includes(c.toLowerCase()) || (c === "Bengaluru" && lower.includes("bangalore"))) {
      city = c;
      break;
    }
  }

  // 2. Requested diet + monotonic anti-relaxation merge
  let requestedDiet: DietType | null = null;
  if (/\bjain\b/i.test(lower)) {
    requestedDiet = "jain";
  } else if (/\beggetarian\b/i.test(lower)) {
    requestedDiet = "eggetarian";
  } else if (
    /\b(vegetarian|pure\s+veg|veg\s+only|i(?:'m|\s+am)\s+veg|veg\s+food|veg\s+dinner|veg\s+lunch|shakahari)\b/i.test(
      lower,
    )
  ) {
    requestedDiet = "veg";
  } else if (/\b(non[-\s]?veg)\b/i.test(lower)) {
    requestedDiet = "nonveg";
  }

  const dietResolution = resolveEffectiveDiet(profile.diet, requestedDiet ?? undefined);

  // 3. Requested allergens + additive union merge
  const reqAllergensRaw: string[] = [];
  for (const { re, canonical } of ALLERGEN_PATTERNS) {
    if (re.test(message)) {
      reqAllergensRaw.push(canonical);
    }
  }
  const allergenResolution = resolveEffectiveAllergens(
    profile.allergens,
    normalizeAllergens(reqAllergensRaw),
  );

  // 4. Requested budget & all-inclusive dish subtotal headroom (English + Hinglish)
  const budgetMatch =
    message.match(
      /(?:under|below|within|max(?:imum)?|budget(?:\s+of)?|keep\s+it\s+under|less\s+than)\s*(?:₹|rs\.?|inr)?\s*(\d{2,5})/i,
    ) ??
    message.match(
      /(?:₹|rs\.?|inr)?\s*(\d{2,5})\s*(?:rupees?|rupaye|rs\.?)?\s*(?:max|budget|only|tak|ke\s+andar|se\s+kam)\b/i,
    );
  let requestedBudgetInr = budgetMatch ? Number(budgetMatch[1]) : null;
  if (requestedBudgetInr === null) {
    if (/\bteen\s+sau\b/i.test(lower)) requestedBudgetInr = 300;
    else if (/\bpaanch\s+sau\b/i.test(lower)) requestedBudgetInr = 500;
    else if (/\bdo\s+sau\b/i.test(lower)) requestedBudgetInr = 200;
    else if (/\bchar\s+sau\b/i.test(lower)) requestedBudgetInr = 400;
  }
  const maxDishSubtotalForBudgetInr =
    requestedBudgetInr !== null
      ? computeMaxSubtotalForBudget(requestedBudgetInr).maxAllowedSubtotalInr
      : null;

  // 5. Delivery ETA limit (English + Hinglish)
  const etaMatch = message.match(
    /(?:in|within|under|less\s+than|arrives?\s+in|deliver(?:ed|y)?\s+in)\s*(\d{1,3})\s*(?:min|mins|minutes|m)\b/i,
  );
  const maxEtaMinutes = etaMatch
    ? Number(etaMatch[1])
    : /\b(?:half\s+an\s+hour|aadhe\s+ghante|30\s*min)\b/i.test(lower)
      ? 30
      : null;

  // 6. Rating floor
  const ratingMatch = message.match(
    /(?:rated|rating)\s*(?:above|over|>=?|at\s+least)?\s*([3-5](?:\.\d)?)/i,
  );
  const minRating = ratingMatch ? Math.min(5, Number(ratingMatch[1])) : null;

  // 7. Spice preference mapped to dataset 0–5 scale
  let spicePreference: GenieExtractedConstraints["spicePreference"] = null;
  let minSpiceLevel: number | null = null;
  let maxSpiceLevel: number | null = null;
  if (/\b(extra\s+spicy|very\s+spicy|super\s+spicy|fiery|bahut\s+teekha)\b/i.test(lower)) {
    spicePreference = "extra_spicy";
    minSpiceLevel = 4;
  } else if (/\b(less\s+spicy|mild|light|not\s+spicy|non[-\s]?spicy|kam\s+teekha)\b/i.test(lower)) {
    spicePreference = "mild";
    maxSpiceLevel = 2;
  } else if (/\b(medium\s+spicy|moderate\s+spice)\b/i.test(lower)) {
    spicePreference = "medium";
    minSpiceLevel = 2;
    maxSpiceLevel = 3;
  } else if (/\b(spicy|teekha|hot|masaledar|chatpata)\b/i.test(lower)) {
    spicePreference = "spicy";
    minSpiceLevel = 3;
  }

  // 8. Cuisine & restaurant name hint (with Step 10.3 regional food glossary fallback)
  const cuisine =
    KNOWN_CUISINES.find((c) => lower.includes(c.toLowerCase())) ??
    multilingual.regionalFoodMatches[0]?.inferredCuisine ??
    null;

  const restMatch = message.match(
    /\bfrom\s+([A-Z][A-Za-z0-9'&\s]{1,40}?)(?:[,!?;.]|$|\s+(?:under|with|for|whatever|please|in\s))/,
  );
  const restaurantNameHint = restMatch?.[1]?.trim() ?? null;

  // 9. Dish query keyword (with Step 10.3 regional food glossary fallback)
  const matchedDishes = DISH_KEYWORDS.filter((kw) => lower.includes(kw));
  const dishQuery =
    multilingual.regionalFoodMatches.length > 0
      ? multilingual.regionalFoodMatches[0]!.canonicalDish
      : matchedDishes.length > 0
        ? matchedDishes.join(" ")
        : null;

  // 10. Quantity extraction ("order 10 paneer biryanis", "for two", "make it 2")
  let quantity: number | null = null;
  const qtyDigit =
    message.match(/\b(?:order|add|want|get|make\s+it|set\s+(?:it\s+)?to)\s+(\d{1,2})\b/i) ??
    message.match(/\bfor\s+(\d{1,2})\b/i);
  if (qtyDigit) {
    quantity = Math.min(25, Math.max(0, Number(qtyDigit[1])));
  } else {
    const qtyWord = message.match(
      /\b(?:make\s+it|for|order|add)\s+(one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|paanch)\b/i,
    );
    if (qtyWord?.[1]) {
      quantity = WORD_NUMBERS[qtyWord[1].toLowerCase()] ?? null;
    }
  }

  return {
    city,
    profileDiet: profile.diet,
    requestedDiet,
    effectiveDiet: dietResolution.effectiveDiet ?? profile.diet,
    dietRelaxationBlocked: dietResolution.relaxationAttemptBlocked,
    profileAllergens: allergenResolution.profileAllergens,
    requestedAllergens: allergenResolution.requestedAllergens,
    effectiveAllergens: allergenResolution.effectiveAllergens,
    defaultBudgetInr: profile.defaultBudget,
    requestedBudgetInr,
    maxDishSubtotalForBudgetInr,
    maxEtaMinutes,
    minRating,
    minSpiceLevel,
    maxSpiceLevel,
    spicePreference,
    cuisine,
    dishQuery,
    restaurantNameHint,
    quantity,
  };
}
