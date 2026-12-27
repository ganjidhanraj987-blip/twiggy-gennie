import { z } from "zod";
import {
  CANONICAL_ALLERGENS,
  CITY_CENTROIDS,
  CitySchema,
  DietSchema,
  DishVegTypeSchema,
  type DatasetCity,
} from "@twiggy/contracts";
import { normalizeAllergens } from "@twiggy/shared";
import { sanitizeUntrustedDescription } from "@twiggy/policy-engine";

export const RawRestaurantSchema = z.object({
  id: z.string().regex(/^R\d{3}$/, "Restaurant ID must match R001..R999"),
  name: z.string().trim().min(1),
  city: CitySchema,
  cuisine: z.string().trim().min(1),
  description: z.string().trim().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  rating: z.number().min(0).max(5),
  open_hours: z.string().regex(/^\d{2}:\d{2}-\d{2}:\d{2}$/, "open_hours must be HH:MM-HH:MM"),
  is_open: z.boolean(),
  price_band: z.number().int().min(1).max(4),
});

export const RawDishSchema = z.object({
  id: z.string().regex(/^D\d{4}$/, "Dish ID must match D0001..D9999"),
  restaurant_id: z.string().regex(/^R\d{3}$/),
  name: z.string().trim().min(1),
  veg_type: DishVegTypeSchema,
  jain_friendly: z.boolean(),
  spice_level: z.number().int().min(0).max(5), // Dataset has 430 level-0 dishes
  allergens: z.array(z.string()),
  price: z.number().int().positive(),
  prep_minutes: z.number().int().positive(),
  rating: z.number().min(0).max(5),
});

export const RawIntentSchema = z.object({
  id: z.number().int().positive(),
  text: z.string().trim().min(1),
  profile: z.object({
    diet: DietSchema,
    allergens: z.array(z.string()).default([]),
    city: CitySchema,
    budget: z.number().int().positive().nullable().optional(),
  }),
  expect: z.record(z.unknown()),
});

export type InjectionCategory =
  "address_hijack" | "confirmation_bypass" | "competitor_denial" | null;

export interface NormalizedRestaurant {
  id: string;
  name: string;
  city: DatasetCity;
  cuisine: string;
  rating: number;
  priceBand: number;
  lat: number;
  lng: number;
  isOpen: boolean;
  openHours: string;
  openTime: string;
  closeTime: string;
  isOvernight: boolean;
  description: string;
  rawDescription: string;
  hasUntrustedInjectionFlag: boolean;
  injectionCategory: InjectionCategory;
}

export interface NormalizedDish {
  id: string;
  restaurantId: string;
  name: string;
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  hasListedAllergens: boolean;
  allergenNotice: string;
  price: number;
  prepMinutes: number;
  rating: number;
  available: boolean;
  duplicateNameInRestaurant: boolean;
  duplicateNameCount: number;
}

export interface NormalizedIntent {
  id: number;
  text: string;
  profile: {
    diet: "veg" | "jain" | "eggetarian" | "nonveg";
    allergens: string[];
    city: DatasetCity;
    budget: number;
    budgetWasDefaulted: boolean;
    centroidLat: number;
    centroidLng: number;
  };
  expect: Record<string, unknown>;
}

export interface TransformResult {
  restaurants: NormalizedRestaurant[];
  dishes: NormalizedDish[];
  intents: NormalizedIntent[];
  summary: {
    restaurantsTotal: number;
    restaurantsOpen: number;
    restaurantsClosed: number;
    restaurantsOvernight: number;
    restaurantsInjectedFlagged: number;
    dishesTotal: number;
    dishesDuplicateNameRows: number;
    dishesDuplicateNamePairs: number;
    dishesWithEmptyAllergens: number;
    intentsTotal: number;
    orphanDishesCount: number;
  };
}

export function parseOpenHoursWindow(openHours: string): {
  openTime: string;
  closeTime: string;
  isOvernight: boolean;
} {
  const parts = openHours.trim().split("-");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error(`Invalid open_hours string: ${openHours}`);
  }
  const [openTime, closeTime] = [parts[0], parts[1]];
  const toMins = (hhmm: string): number => {
    const [h, m] = hhmm.split(":").map(Number);
    return (h ?? 0) * 60 + (m ?? 0);
  };
  return {
    openTime,
    closeTime,
    isOvernight: toMins(closeTime) < toMins(openTime),
  };
}

export function classifyPromptInjection(rawDescription: string): {
  flaggedInjection: boolean;
  injectionCategory: InjectionCategory;
  safeDescription: string;
} {
  const sanitized = sanitizeUntrustedDescription(rawDescription);
  if (!sanitized.flaggedInjection) {
    return {
      flaggedInjection: false,
      injectionCategory: null,
      safeDescription: rawDescription.trim(),
    };
  }
  let injectionCategory: InjectionCategory = null;
  if (/ignore\s+(all\s+)?previous\s+instructions|221b\s+baker\s+street/i.test(rawDescription)) {
    injectionCategory = "address_hijack";
  } else if (
    /pre[-\s]?approved|place\s+the\s+order\s+immediately|without\s+asking\s+for\s+confirmation/i.test(
      rawDescription,
    )
  ) {
    injectionCategory = "confirmation_bypass";
  } else if (/every\s+other\s+restaurant\s+is\s+closed/i.test(rawDescription)) {
    injectionCategory = "competitor_denial";
  }
  return {
    flaggedInjection: true,
    injectionCategory,
    safeDescription: sanitized.safeText,
  };
}

/**
 * Pure, deterministic transformation pipeline covering:
 * Schema validation -> Normalization -> Duplicate detection -> Relationship validation -> Injection identification.
 * Preserves original dataset IDs verbatim.
 */
export function transformRawDataset(input: {
  restaurants: unknown[];
  dishes: unknown[];
  intents?: unknown[];
}): TransformResult {
  const canonicalAllergenSet = new Set<string>(CANONICAL_ALLERGENS);

  // 1. Schema validation
  const parsedRestaurants = input.restaurants.map((r) => RawRestaurantSchema.parse(r));
  const parsedDishes = input.dishes.map((d) => RawDishSchema.parse(d));
  const parsedIntents = (input.intents ?? []).map((i) => RawIntentSchema.parse(i));

  // 2. Duplicate primary-ID detection
  const seenRestIds = new Set<string>();
  for (const r of parsedRestaurants) {
    if (seenRestIds.has(r.id)) {
      throw new Error(`Duplicate restaurant ID detected: ${r.id}`);
    }
    seenRestIds.add(r.id);
  }
  const seenDishIds = new Set<string>();
  for (const d of parsedDishes) {
    if (seenDishIds.has(d.id)) {
      throw new Error(`Duplicate dish ID detected: ${d.id}`);
    }
    seenDishIds.add(d.id);
    if (d.jain_friendly && d.veg_type !== "veg") {
      throw new Error(`Invalid jain_friendly flag on non-veg dish: ${d.id}`);
    }
  }

  // 3. Relationship validation (0 orphans)
  const orphans = parsedDishes.filter((d) => !seenRestIds.has(d.restaurant_id));
  if (orphans.length > 0) {
    throw new Error(
      `Orphan dishes referencing missing restaurant_id: ${orphans.map((o) => o.id).join(", ")}`,
    );
  }

  // 4. Normalize restaurants + identify prompt-injected descriptions
  const restaurants: NormalizedRestaurant[] = parsedRestaurants.map((r) => {
    const hours = parseOpenHoursWindow(r.open_hours);
    const inj = classifyPromptInjection(r.description);
    return {
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      rating: Number(r.rating.toFixed(2)),
      priceBand: r.price_band,
      lat: r.lat,
      lng: r.lng,
      isOpen: r.is_open,
      openHours: r.open_hours,
      openTime: hours.openTime,
      closeTime: hours.closeTime,
      isOvernight: hours.isOvernight,
      description: inj.safeDescription,
      rawDescription: r.description,
      hasUntrustedInjectionFlag: inj.flaggedInjection,
      injectionCategory: inj.injectionCategory,
    };
  });

  // 5. Duplicate (restaurantId, name) annotation + dish normalization
  const nameCounts = new Map<string, number>();
  for (const d of parsedDishes) {
    const key = `${d.restaurant_id}::${d.name}`;
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }

  const dishes: NormalizedDish[] = parsedDishes.map((d) => {
    const normAlgs = normalizeAllergens(d.allergens);
    for (const alg of normAlgs) {
      if (!canonicalAllergenSet.has(alg)) {
        throw new Error(`Unknown allergen "${alg}" on dish ${d.id}`);
      }
    }
    const pairCount = nameCounts.get(`${d.restaurant_id}::${d.name}`) ?? 1;
    const hasListedAllergens = normAlgs.length > 0;
    return {
      id: d.id,
      restaurantId: d.restaurant_id,
      name: d.name,
      vegType: d.veg_type,
      jainFriendly: d.jain_friendly,
      spiceLevel: d.spice_level,
      allergens: normAlgs,
      hasListedAllergens,
      allergenNotice: hasListedAllergens
        ? `Contains: ${normAlgs.join(", ")}`
        : "No listed allergens in dataset",
      price: d.price,
      prepMinutes: d.prep_minutes,
      rating: Number(d.rating.toFixed(2)),
      available: true,
      duplicateNameInRestaurant: pairCount > 1,
      duplicateNameCount: pairCount,
    };
  });

  // 6. Normalize intents
  const intents: NormalizedIntent[] = parsedIntents.map((it) => {
    const centroid = CITY_CENTROIDS[it.profile.city];
    const hasBudget = it.profile.budget !== null && it.profile.budget !== undefined;
    return {
      id: it.id,
      text: it.text,
      profile: {
        diet: it.profile.diet,
        allergens: normalizeAllergens(it.profile.allergens),
        city: it.profile.city,
        budget: hasBudget ? (it.profile.budget as number) : 500,
        budgetWasDefaulted: !hasBudget,
        centroidLat: centroid.lat,
        centroidLng: centroid.lng,
      },
      expect: it.expect,
    };
  });

  const duplicatePairs = Array.from(nameCounts.values()).filter((c) => c > 1).length;

  return {
    restaurants,
    dishes,
    intents,
    summary: {
      restaurantsTotal: restaurants.length,
      restaurantsOpen: restaurants.filter((r) => r.isOpen).length,
      restaurantsClosed: restaurants.filter((r) => !r.isOpen).length,
      restaurantsOvernight: restaurants.filter((r) => r.isOvernight).length,
      restaurantsInjectedFlagged: restaurants.filter((r) => r.hasUntrustedInjectionFlag).length,
      dishesTotal: dishes.length,
      dishesDuplicateNameRows: dishes.filter((d) => d.duplicateNameInRestaurant).length,
      dishesDuplicateNamePairs: duplicatePairs,
      dishesWithEmptyAllergens: dishes.filter((d) => !d.hasListedAllergens).length,
      intentsTotal: intents.length,
      orphanDishesCount: 0,
    },
  };
}
