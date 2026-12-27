import {
  CITY_CENTROIDS,
  ContextualSuggestionQuerySchema,
  type ContextualDishRecommendation,
  type ContextualSuggestionResponse,
  type DatasetCity,
  type DietType,
  type TimeOfDaySlot,
  type WeatherCondition,
} from "@twiggy/contracts";
import { prisma } from "@twiggy/database";
import {
  resolveEffectiveDiet,
  validateAllergens,
  validateDietaryCompatibility,
  validateDishAvailability,
  validateRestaurantAvailability,
} from "@twiggy/policy-engine";
import { calculateDeliveryEtaMinutes, normalizeAllergens } from "@twiggy/shared";

interface ContextFoodProfile {
  cuisines: readonly string[];
  keywords: readonly string[];
  preferredSpiceRange: readonly [number, number];
  label: string;
  reasonTag: string;
}

const TIME_PROFILES: Readonly<Record<TimeOfDaySlot, ContextFoodProfile>> = {
  breakfast: {
    cuisines: ["South Indian", "Healthy", "North Indian"],
    keywords: ["dosa", "idli", "vada", "upma", "paratha", "khichdi", "sprouts"],
    preferredSpiceRange: [0, 2],
    label: "Morning Breakfast",
    reasonTag: "Fresh morning start",
  },
  lunch: {
    cuisines: ["Biryani", "North Indian", "South Indian", "Healthy"],
    keywords: ["biryani", "thali", "paneer", "dal", "rice", "salad", "bowl"],
    preferredSpiceRange: [1, 4],
    label: "Midday Lunch",
    reasonTag: "Balanced lunch pick",
  },
  evening_snack: {
    cuisines: ["Street Food", "Chinese", "South Indian", "Desserts"],
    keywords: [
      "pani puri",
      "pav bhaji",
      "vada pav",
      "bhel",
      "dabeli",
      "roll",
      "manchurian",
      "dosa",
    ],
    preferredSpiceRange: [2, 4],
    label: "Evening Cravings",
    reasonTag: "Crisp evening snack",
  },
  dinner: {
    cuisines: ["North Indian", "Biryani", "Chinese", "Seafood"],
    keywords: ["biryani", "paneer", "butter", "dal", "noodles", "curry", "fried rice"],
    preferredSpiceRange: [1, 4],
    label: "Dinner Comfort",
    reasonTag: "Hearty dinner favourite",
  },
  late_night: {
    cuisines: ["Biryani", "Chinese", "Desserts", "Street Food"],
    keywords: ["biryani", "noodles", "fried rice", "roll", "brownie", "gulab jamun"],
    preferredSpiceRange: [1, 3],
    label: "Late-Night Bites",
    reasonTag: "Quick late-night comfort",
  },
};

const WEATHER_PROFILES: Readonly<Record<WeatherCondition, ContextFoodProfile>> = {
  rainy: {
    cuisines: ["Street Food", "Biryani", "Chinese", "North Indian"],
    keywords: [
      "pav bhaji",
      "vada pav",
      "biryani",
      "manchurian",
      "noodles",
      "chilli",
      "gulab jamun",
      "sambar",
    ],
    preferredSpiceRange: [3, 5],
    label: "Rainy & Monsoon",
    reasonTag: "Hot & comforting for rainy weather",
  },
  hot: {
    cuisines: ["Healthy", "South Indian", "Desserts"],
    keywords: [
      "salad",
      "quinoa",
      "custard",
      "rasmalai",
      "idli",
      "lemon rice",
      "sprouts",
      "khichdi",
    ],
    preferredSpiceRange: [0, 2],
    label: "Warm & Sunny",
    reasonTag: "Light & refreshing for hot weather",
  },
  cool: {
    cuisines: ["North Indian", "Biryani", "Desserts"],
    keywords: [
      "biryani",
      "dal makhani",
      "paneer butter masala",
      "butter chicken",
      "rogan josh",
      "gulab jamun",
      "paratha",
    ],
    preferredSpiceRange: [2, 4],
    label: "Cool & Breezy",
    reasonTag: "Rich & warming for cool weather",
  },
  cloudy: {
    cuisines: ["Street Food", "Chinese", "South Indian", "Biryani"],
    keywords: ["dosa", "vada", "chilli paneer", "hakka", "biryani", "chaat", "pav bhaji"],
    preferredSpiceRange: [2, 4],
    label: "Cloudy Skies",
    reasonTag: "Savory pick for overcast weather",
  },
  pleasant: {
    cuisines: ["Biryani", "North Indian", "South Indian", "Healthy"],
    keywords: ["biryani", "dosa", "paneer", "bowl", "thali", "rasmalai"],
    preferredSpiceRange: [1, 3],
    label: "Pleasant Weather",
    reasonTag: "Chef-recommended all-weather favourite",
  },
};

const CITY_DEFAULT_WEATHER: Readonly<Record<string, WeatherCondition>> = {
  Bengaluru: "pleasant",
  Hyderabad: "hot",
  Mumbai: "rainy",
  Delhi: "cool",
  Pune: "pleasant",
  Chennai: "hot",
};

/**
 * Deterministically maps an IST 24-hour clock hour (0–23) to a culinary TimeOfDaySlot.
 */
export function detectTimeOfDaySlot(hourInput?: number): TimeOfDaySlot {
  const hour =
    typeof hourInput === "number" && Number.isFinite(hourInput)
      ? Math.max(0, Math.min(23, Math.floor(hourInput)))
      : (new Date().getUTCHours() + 5) % 24; // Deterministic IST approximation

  if (hour >= 6 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 16) return "lunch";
  if (hour >= 16 && hour < 19) return "evening_snack";
  if (hour >= 19 && hour < 23) return "dinner";
  return "late_night";
}

export function resolveDefaultWeatherForCity(city: string): WeatherCondition {
  return CITY_DEFAULT_WEATHER[city] ?? "pleasant";
}

export function scoreContextualDish(params: {
  dishName: string;
  cuisine: string;
  spiceLevel: number;
  rating: number;
  estimatedMinutes: number;
  price: number;
  maxBudget: number | null;
  weather: WeatherCondition;
  timeOfDay: TimeOfDaySlot;
}): { score: number; reason: string } {
  const tProf = TIME_PROFILES[params.timeOfDay];
  const wProf = WEATHER_PROFILES[params.weather];
  const lowerName = params.dishName.toLowerCase();

  let score = params.rating * 10; // 0..50 base quality
  const reasons: string[] = [];

  if (wProf.cuisines.includes(params.cuisine)) {
    score += 18;
    reasons.push(wProf.reasonTag);
  }
  if (tProf.cuisines.includes(params.cuisine)) {
    score += 14;
    reasons.push(tProf.reasonTag);
  }
  if (wProf.keywords.some((kw) => lowerName.includes(kw))) {
    score += 14;
  }
  if (tProf.keywords.some((kw) => lowerName.includes(kw))) {
    score += 10;
  }
  if (
    params.spiceLevel >= wProf.preferredSpiceRange[0] &&
    params.spiceLevel <= wProf.preferredSpiceRange[1]
  ) {
    score += 6;
  }
  if (params.estimatedMinutes <= 30) {
    score += 6;
  }
  if (params.maxBudget !== null && params.price <= params.maxBudget) {
    score += 5;
  }

  return {
    score: Math.round(score * 10) / 10,
    reason:
      reasons.length > 0
        ? reasons.slice(0, 2).join(" · ")
        : `${wProf.reasonTag} · ${tProf.reasonTag}`,
  };
}

export interface ContextualDishCandidate {
  dishId: string;
  dishName: string;
  restaurantId: string;
  restaurantName: string;
  city: string;
  cuisine: string;
  price: number;
  rating: number;
  prepMinutes: number;
  restaurantLat: number;
  restaurantLng: number;
  restaurantIsOpen: boolean;
  available: boolean;
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  allergenNotice: string;
}

/**
 * Pure, testable contextual recommendation planner that strictly applies `@twiggy/policy-engine`
 * rules before scoring candidates by weather + time-of-day suitability.
 */
export function buildContextualSuggestionsFromCandidates(params: {
  candidates: readonly ContextualDishCandidate[];
  city: string;
  weather: WeatherCondition;
  timeOfDay: TimeOfDaySlot;
  diet: DietType;
  excludedAllergens: readonly string[];
  maxBudget: number | null;
  limit: number;
}): ContextualSuggestionResponse {
  const origin = CITY_CENTROIDS[params.city as DatasetCity] ?? CITY_CENTROIDS.Bengaluru;
  const wProf = WEATHER_PROFILES[params.weather];
  const tProf = TIME_PROFILES[params.timeOfDay];

  const eligible: ContextualDishRecommendation[] = [];

  for (const c of params.candidates) {
    if (c.city.toLowerCase() !== params.city.toLowerCase()) continue;

    // Hard PolicyEngine gates (NEVER bypassed by weather or time-of-day scoring)
    const restAvail = validateRestaurantAvailability({
      id: c.restaurantId,
      name: c.restaurantName,
      isOpen: c.restaurantIsOpen,
    });
    if (!restAvail.allowed) continue;

    const policyDish = {
      id: c.dishId,
      name: c.dishName,
      vegType: c.vegType,
      jainFriendly: c.jainFriendly,
      allergens: c.allergens,
      available: c.available,
      price: c.price,
    };

    const dishAvail = validateDishAvailability(policyDish);
    if (!dishAvail.allowed) continue;

    const dietRes = validateDietaryCompatibility(params.diet, policyDish);
    if (!dietRes.allowed) continue;

    const algRes = validateAllergens(params.excludedAllergens, policyDish);
    if (!algRes.allowed) continue;

    if (params.maxBudget !== null && c.price > params.maxBudget) continue;

    const eta = calculateDeliveryEtaMinutes(
      c.prepMinutes,
      origin.lat,
      origin.lng,
      c.restaurantLat,
      c.restaurantLng,
    );

    const scored = scoreContextualDish({
      dishName: c.dishName,
      cuisine: c.cuisine,
      spiceLevel: c.spiceLevel,
      rating: c.rating,
      estimatedMinutes: eta.etaMinutes,
      price: c.price,
      maxBudget: params.maxBudget,
      weather: params.weather,
      timeOfDay: params.timeOfDay,
    });

    eligible.push({
      dishId: c.dishId,
      dishName: c.dishName,
      restaurantId: c.restaurantId,
      restaurantName: c.restaurantName,
      city: c.city,
      cuisine: c.cuisine,
      price: c.price,
      rating: c.rating,
      estimatedMinutes: eta.etaMinutes,
      vegType: c.vegType,
      jainFriendly: c.jainFriendly,
      spiceLevel: c.spiceLevel,
      allergens: c.allergens,
      allergenNotice: c.allergenNotice,
      contextScore: scored.score,
      contextReason: scored.reason,
      geniePrompt: `Order ${c.dishName} from ${c.restaurantName} under ₹${Math.max(c.price + 60, 250)}`,
    });
  }

  eligible.sort(
    (a, b) => b.contextScore - a.contextScore || a.estimatedMinutes - b.estimatedMinutes,
  );

  // Deduplicate strictly by base dish name & prefer distinct kitchens (0 variant duplicates)
  const seenBaseDish = new Set<string>();
  const seenRestaurant = new Set<string>();
  const diverse: ContextualDishRecommendation[] = [];
  const stripVariant = (n: string) =>
    n
      .replace(/\s*\((regular|large|combo|special)\)\s*$/i, "")
      .trim()
      .toLowerCase();

  for (const item of eligible) {
    const baseKey = stripVariant(item.dishName);
    if (seenBaseDish.has(baseKey) || seenRestaurant.has(item.restaurantId)) continue;
    seenBaseDish.add(baseKey);
    seenRestaurant.add(item.restaurantId);
    diverse.push(item);
    if (diverse.length >= params.limit) break;
  }
  if (diverse.length < params.limit) {
    for (const item of eligible) {
      const baseKey = stripVariant(item.dishName);
      if (seenBaseDish.has(baseKey)) continue;
      seenBaseDish.add(baseKey);
      diverse.push(item);
      if (diverse.length >= params.limit) break;
    }
  }

  const recommendedCuisines = Array.from(new Set([...wProf.cuisines, ...tProf.cuisines])).slice(
    0,
    4,
  );

  return {
    city: params.city,
    weather: params.weather,
    weatherLabel: wProf.label,
    timeOfDay: params.timeOfDay,
    timeOfDayLabel: tProf.label,
    headline: `${tProf.label} Picks for ${wProf.label} in ${params.city}`,
    subheadline: `${wProf.reasonTag} — filtered strictly for your ${params.diet} profile${
      params.excludedAllergens.length > 0
        ? ` (excluding ${params.excludedAllergens.join(", ")})`
        : ""
    }.`,
    recommendedCuisines,
    policyGuardrailsApplied: {
      diet: params.diet,
      excludedAllergens: [...params.excludedAllergens],
      maxBudget: params.maxBudget,
      openOnly: true,
    },
    suggestions: diverse,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Live Prisma-backed contextual recommendations endpoint service.
 * Consumes authenticated user profile safety rules automatically when `userId` is provided.
 */
export async function getContextualFoodSuggestions(
  rawQuery: unknown,
  context?: { userId?: string },
): Promise<ContextualSuggestionResponse> {
  const parsed = ContextualSuggestionQuerySchema.parse(rawQuery ?? {});

  let profileCity = "Bengaluru";
  let profileDiet: DietType = "nonveg";
  let profileAllergens: string[] = [];

  if (context?.userId) {
    const prof = await prisma.userProfile.findUnique({ where: { userId: context.userId } });
    if (prof) {
      profileCity = prof.city || profileCity;
      profileDiet = (prof.diet as DietType) ?? profileDiet;
      profileAllergens = prof.allergens ?? [];
    }
  }

  const city = parsed.city?.trim() || profileCity;
  const effectiveDiet = resolveEffectiveDiet(profileDiet, parsed.diet).effectiveDiet ?? profileDiet;
  const rawExcl = Array.isArray(parsed.excludeAllergens)
    ? parsed.excludeAllergens
    : parsed.excludeAllergens
      ? parsed.excludeAllergens.split(",")
      : [];
  const excludedAllergens = normalizeAllergens([...profileAllergens, ...rawExcl]);
  const weather = parsed.weather ?? resolveDefaultWeatherForCity(city);
  const timeOfDay = parsed.timeOfDay ?? detectTimeOfDaySlot(parsed.hour);

  const dbDishes = await prisma.dish.findMany({
    where: {
      available: true,
      restaurant: {
        city: { equals: city, mode: "insensitive" },
        status: { isOpen: true },
      },
    },
    include: {
      restaurant: {
        include: { status: true },
      },
    },
    take: 250,
  });

  const candidates: ContextualDishCandidate[] = dbDishes.map((d) => ({
    dishId: d.id,
    dishName: d.name,
    restaurantId: d.restaurantId,
    restaurantName: d.restaurant.name,
    city: d.restaurant.city,
    cuisine: d.restaurant.cuisine,
    price: d.price,
    rating: d.rating ?? d.restaurant.rating,
    prepMinutes: d.prepMinutes,
    restaurantLat: d.restaurant.lat,
    restaurantLng: d.restaurant.lng,
    restaurantIsOpen: d.restaurant.status?.isOpen !== false,
    available: d.available,
    vegType: d.vegType as "veg" | "egg" | "nonveg",
    jainFriendly: d.jainFriendly,
    spiceLevel: d.spiceLevel,
    allergens: d.allergens,
    allergenNotice:
      d.allergens.length > 0
        ? `Listed allergens: ${d.allergens.join(", ")}`
        : "No listed allergens in dataset",
  }));

  return buildContextualSuggestionsFromCandidates({
    candidates,
    city,
    weather,
    timeOfDay,
    diet: effectiveDiet,
    excludedAllergens,
    maxBudget: parsed.maxBudget ?? null,
    limit: parsed.limit,
  });
}
