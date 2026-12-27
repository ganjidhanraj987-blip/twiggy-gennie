import {
  ERROR_CODES,
  RestaurantDiscoveryQuerySchema,
  type DatasetCity,
  type DeliveryEtaModel,
  type DietType,
  type DishVegType,
  type MatchingDishPreview,
  type RestaurantDiscoveryItem,
  type RestaurantDiscoveryQuery,
  type RestaurantSortOption,
} from "@twiggy/contracts";
import {
  buildPaginationMeta,
  normalizePagination,
  prisma,
  type PaginationMeta,
} from "@twiggy/database";
import {
  resolveEffectiveAllergens,
  resolveEffectiveDiet,
  sanitizeUntrustedDescription,
  sanitizeUntrustedDishName,
  validateAllergens,
  validateDietaryCompatibility,
  validateDishAvailability,
} from "@twiggy/policy-engine";
import { AppError, normalizeAllergens } from "@twiggy/shared";
import {
  estimateDeliveryForCoordinates,
  getDeliveryModelConfig,
  resolveCustomerDeliveryOrigin,
  type DeliveryModelConfig,
} from "./deliveryService";

export interface DiscoveryDishRecord {
  id: string;
  restaurantId: string;
  name: string;
  vegType: DishVegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: readonly string[];
  allergenNotice?: string;
  price: number;
  prepMinutes: number;
  rating: number;
  available: boolean;
}

export interface DiscoveryRestaurantRecord {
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
  description: string;
  hasUntrustedInjectionFlag?: boolean;
  dishes: readonly DiscoveryDishRecord[];
}

export interface DiscoveryUserContext {
  city?: DatasetCity;
  lat?: number;
  lng?: number;
  diet?: DietType;
  allergens?: readonly string[];
  defaultBudget?: number;
}

export interface RestaurantDiscoveryResult {
  restaurants: RestaurantDiscoveryItem[];
  pagination: PaginationMeta;
  appliedFilters: {
    city?: DatasetCity;
    searchText?: string;
    cuisine?: string;
    diet?: DietType;
    excludedAllergens: string[];
    maxPrice?: number;
    maxPriceBand?: number;
    minRating?: number;
    maxEtaMinutes?: number;
    minSpiceLevel?: number;
    maxSpiceLevel?: number;
    openOnly: boolean;
    sortBy: RestaurantSortOption;
  };
  etaModel: DeliveryEtaModel;
}

export interface RestaurantDetailResult {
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
  description: string;
  hasUntrustedInjectionFlag: boolean;
  distanceKm: number;
  travelMinutes: number;
  minPrepMinutes: number;
  etaMinutes: number;
  startingPrice: number;
  totalDishes: number;
  eligibleDishCount: number;
  hasVegOptions: boolean;
  hasJainOptions: boolean;
  status: {
    isOpen: boolean;
    acceptingOrders: boolean;
    statusReason: string | null;
    busyMinutesOffset: number;
  };
  hours: Array<{
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    isOvernight: boolean;
    isClosedDay: boolean;
  }>;
  etaModel: DeliveryEtaModel;
}

export function getConfiguredDeliverySpeedKmh(): number {
  return getDeliveryModelConfig().speedKmh;
}

function dishMatchesCriteria(
  dish: DiscoveryDishRecord,
  criteria: {
    diet?: DietType;
    excludedAllergens: readonly string[];
    maxPrice?: number;
    minSpiceLevel?: number;
    maxSpiceLevel?: number;
    dishTextFilter?: string;
    maxPrepMinutes?: number;
  },
): boolean {
  if (!validateDishAvailability(dish).allowed) {
    return false;
  }
  if (criteria.diet && !validateDietaryCompatibility(criteria.diet, dish).allowed) {
    return false;
  }
  if (
    criteria.excludedAllergens.length > 0 &&
    !validateAllergens(criteria.excludedAllergens, dish).allowed
  ) {
    return false;
  }
  if (criteria.maxPrice !== undefined && dish.price > criteria.maxPrice) {
    return false;
  }
  if (criteria.minSpiceLevel !== undefined && dish.spiceLevel < criteria.minSpiceLevel) {
    return false;
  }
  if (criteria.maxSpiceLevel !== undefined && dish.spiceLevel > criteria.maxSpiceLevel) {
    return false;
  }
  if (criteria.maxPrepMinutes !== undefined && dish.prepMinutes > criteria.maxPrepMinutes) {
    return false;
  }
  if (
    criteria.dishTextFilter &&
    !dish.name.toLowerCase().includes(criteria.dishTextFilter.toLowerCase())
  ) {
    return false;
  }
  return true;
}

/**
 * Pure, deterministic restaurant discovery engine shared by:
 *  - Fastify REST GET /api/restaurants
 *  - Remote MCP tool search_restaurants
 *  - Offline unit & evaluation harness verification
 *
 * Enforces PolicyEngine dietary & allergen compatibility, sanitizes untrusted descriptions,
 * applies the exact Haversine ETA model (prepMinutes + ceil((distanceKm / speedKmh) * 60)),
 * sorts deterministically, and paginates results.
 */
export function filterAndRankRestaurants(
  records: readonly DiscoveryRestaurantRecord[],
  rawQuery: Partial<RestaurantDiscoveryQuery> = {},
  userCtx?: DiscoveryUserContext,
  speedOrConfig?: number | Partial<DeliveryModelConfig>,
): RestaurantDiscoveryResult {
  const parsed = RestaurantDiscoveryQuerySchema.parse(rawQuery);
  const envCfg = getDeliveryModelConfig();
  const deliveryConfig: DeliveryModelConfig =
    typeof speedOrConfig === "number"
      ? { speedKmh: speedOrConfig, handlingMinutes: envCfg.handlingMinutes }
      : {
          speedKmh: speedOrConfig?.speedKmh ?? envCfg.speedKmh,
          handlingMinutes: speedOrConfig?.handlingMinutes ?? envCfg.handlingMinutes,
        };

  const effectiveCity = parsed.allCities ? undefined : (parsed.city ?? userCtx?.city);
  const searchText = (parsed.q ?? parsed.query)?.trim() || undefined;
  const requestedDiet: DietType | undefined = parsed.diet ?? (parsed.vegOnly ? "veg" : undefined);
  const dietResolution = resolveEffectiveDiet(userCtx?.diet, requestedDiet);
  const effectiveDiet: DietType | undefined = dietResolution.effectiveDiet;
  const excludedAllergens = resolveEffectiveAllergens(
    userCtx?.allergens,
    parsed.excludeAllergens,
  ).effectiveAllergens;
  const effectiveMaxPrice = parsed.maxPrice ?? parsed.maxBudget;
  const origin = resolveCustomerDeliveryOrigin({
    targetCity: effectiveCity,
    queryLat: parsed.lat,
    queryLng: parsed.lng,
    userContext: userCtx,
  });

  const matchedItems: RestaurantDiscoveryItem[] = [];

  for (const rest of records) {
    if (effectiveCity && rest.city !== effectiveCity) continue;
    if (parsed.openOnly && !rest.isOpen) continue;
    if (
      parsed.cuisine &&
      rest.cuisine.toLowerCase() !== parsed.cuisine.trim().toLowerCase()
    ) {
      continue;
    }
    if (parsed.minRating !== undefined && rest.rating < parsed.minRating) continue;
    if (parsed.maxPriceBand !== undefined && rest.priceBand > parsed.maxPriceBand) continue;

    // Deterministic travel + handling estimate from single-source deliveryService
    const baseEta = estimateDeliveryForCoordinates({
      preparationMinutes: 0,
      origin,
      restaurantLat: rest.lat,
      restaurantLng: rest.lng,
      config: deliveryConfig,
    });
    const maxPrepForEta =
      parsed.maxEtaMinutes !== undefined
        ? parsed.maxEtaMinutes - baseEta.travelMinutes - baseEta.handlingMinutes
        : undefined;

    if (maxPrepForEta !== undefined && maxPrepForEta <= 0) {
      continue;
    }

    const searchLower = searchText?.toLowerCase();
    const restaurantTextMatches =
      !searchLower ||
      rest.name.toLowerCase().includes(searchLower) ||
      rest.cuisine.toLowerCase().includes(searchLower);

    // Filter dishes with PolicyEngine + price + spice + ETA ceiling
    const eligibleDishes = rest.dishes.filter((dish) =>
      dishMatchesCriteria(dish, {
        diet: effectiveDiet,
        excludedAllergens,
        maxPrice: effectiveMaxPrice,
        minSpiceLevel: parsed.minSpiceLevel,
        maxSpiceLevel: parsed.maxSpiceLevel,
        dishTextFilter: restaurantTextMatches ? undefined : searchText,
        maxPrepMinutes: maxPrepForEta,
      }),
    );

    // Must have at least 1 eligible dish satisfying active dietary/allergen/price/spice/ETA/search constraints
    if (eligibleDishes.length === 0) {
      continue;
    }

    const sortedDishes = [...eligibleDishes].sort((a, b) => {
      if (a.price !== b.price) return a.price - b.price;
      if (a.prepMinutes !== b.prepMinutes) return a.prepMinutes - b.prepMinutes;
      return a.id.localeCompare(b.id);
    });

    const minPrepMinutes = Math.min(...sortedDishes.map((d) => d.prepMinutes));
    const startingPrice = sortedDishes[0]!.price;
    const etaMinutes = minPrepMinutes + baseEta.travelMinutes + baseEta.handlingMinutes;

    if (parsed.maxEtaMinutes !== undefined && etaMinutes > parsed.maxEtaMinutes) {
      continue;
    }

    const sanitized = sanitizeUntrustedDescription(rest.description);
    const hasVegOptions = rest.dishes.some((d) => d.available && d.vegType === "veg");
    const hasJainOptions = rest.dishes.some(
      (d) => d.available && d.vegType === "veg" && d.jainFriendly,
    );

    const topMatchingDishes: MatchingDishPreview[] = sortedDishes.slice(0, 5).map((d) => ({
      id: d.id,
      name: sanitizeUntrustedDishName(d.name).safeName,
      vegType: d.vegType,
      jainFriendly: d.jainFriendly,
      spiceLevel: d.spiceLevel,
      allergens: normalizeAllergens(d.allergens),
      allergenNotice:
        d.allergenNotice ??
        (d.allergens.length > 0
          ? `Contains: ${normalizeAllergens(d.allergens).join(", ")}`
          : "No listed allergens in dataset"),
      price: d.price,
      prepMinutes: d.prepMinutes,
      etaMinutes: d.prepMinutes + baseEta.travelMinutes + baseEta.handlingMinutes,
      rating: d.rating,
    }));

    matchedItems.push({
      id: rest.id,
      name: rest.name,
      city: rest.city,
      cuisine: rest.cuisine,
      rating: rest.rating,
      priceBand: rest.priceBand,
      lat: rest.lat,
      lng: rest.lng,
      isOpen: rest.isOpen,
      openHours: rest.openHours,
      description: sanitized.safeText,
      hasUntrustedInjectionFlag: Boolean(
        rest.hasUntrustedInjectionFlag || sanitized.flaggedInjection,
      ),
      distanceKm: baseEta.distanceKm,
      travelMinutes: baseEta.travelMinutes,
      minPrepMinutes,
      etaMinutes,
      startingPrice,
      matchingDishCount: sortedDishes.length,
      hasVegOptions,
      hasJainOptions,
      topMatchingDishes,
    });
  }

  // Deterministic multi-key sorting
  matchedItems.sort((a, b) => {
    if (parsed.sortBy === "eta_asc") {
      if (a.etaMinutes !== b.etaMinutes) return a.etaMinutes - b.etaMinutes;
      if (a.rating !== b.rating) return b.rating - a.rating;
      return a.id.localeCompare(b.id);
    }
    if (parsed.sortBy === "price_asc") {
      if (a.startingPrice !== b.startingPrice) return a.startingPrice - b.startingPrice;
      if (a.rating !== b.rating) return b.rating - a.rating;
      return a.id.localeCompare(b.id);
    }
    if (parsed.sortBy === "price_desc") {
      if (a.startingPrice !== b.startingPrice) return b.startingPrice - a.startingPrice;
      if (a.rating !== b.rating) return b.rating - a.rating;
      return a.id.localeCompare(b.id);
    }
    if (parsed.sortBy === "name_asc") {
      const nameCmp = a.name.localeCompare(b.name);
      return nameCmp !== 0 ? nameCmp : a.id.localeCompare(b.id);
    }
    // Default: rating_desc
    if (a.rating !== b.rating) return b.rating - a.rating;
    if (a.etaMinutes !== b.etaMinutes) return a.etaMinutes - b.etaMinutes;
    return a.id.localeCompare(b.id);
  });

  const pg = normalizePagination({ page: parsed.page, limit: parsed.limit });
  const pagedItems = matchedItems.slice(pg.skip, pg.skip + pg.take);

  return {
    restaurants: pagedItems,
    pagination: buildPaginationMeta(matchedItems.length, pg.page, pg.limit),
    appliedFilters: {
      city: effectiveCity,
      searchText,
      cuisine: parsed.cuisine?.trim() || undefined,
      diet: effectiveDiet,
      excludedAllergens,
      maxPrice: effectiveMaxPrice,
      maxPriceBand: parsed.maxPriceBand,
      minRating: parsed.minRating,
      maxEtaMinutes: parsed.maxEtaMinutes,
      minSpiceLevel: parsed.minSpiceLevel,
      maxSpiceLevel: parsed.maxSpiceLevel,
      openOnly: parsed.openOnly,
      sortBy: parsed.sortBy,
    },
    etaModel: estimateDeliveryForCoordinates({
      preparationMinutes: 0,
      origin,
      restaurantLat: origin.lat,
      restaurantLng: origin.lng,
      config: deliveryConfig,
    }).etaModel,
  };
}

async function loadUserDiscoveryContext(userId?: string): Promise<DiscoveryUserContext | undefined> {
  if (!userId) return undefined;
  const profile = await prisma.userProfile.findUnique({
    where: { userId },
    select: {
      city: true,
      lat: true,
      lng: true,
      diet: true,
      allergens: true,
      defaultBudget: true,
    },
  });
  if (!profile) return undefined;
  return {
    city: profile.city as DatasetCity,
    lat: profile.lat,
    lng: profile.lng,
    diet: profile.diet as DietType,
    allergens: profile.allergens,
    defaultBudget: profile.defaultBudget,
  };
}

/**
 * Database-backed restaurant discovery service used by both Fastify GET /api/restaurants
 * and remote MCP tool search_restaurants.
 */
export async function discoverRestaurants(
  rawQuery: unknown,
  options: { userId?: string; userContext?: DiscoveryUserContext } = {},
): Promise<RestaurantDiscoveryResult> {
  const parsed = RestaurantDiscoveryQuerySchema.parse(rawQuery ?? {});
  const userCtx = options.userContext ?? (await loadUserDiscoveryContext(options.userId));
  const effectiveCity = parsed.allCities ? undefined : (parsed.city ?? userCtx?.city);

  // Indexed PostgreSQL pre-filter on city, isOpen, cuisine, rating & priceBand
  const dbRows = await prisma.restaurant.findMany({
    where: {
      ...(effectiveCity ? { city: effectiveCity } : {}),
      ...(parsed.openOnly ? { isOpen: true } : {}),
      ...(parsed.cuisine
        ? { cuisine: { equals: parsed.cuisine.trim(), mode: "insensitive" } }
        : {}),
      ...(parsed.minRating !== undefined ? { rating: { gte: parsed.minRating } } : {}),
      ...(parsed.maxPriceBand !== undefined ? { priceBand: { lte: parsed.maxPriceBand } } : {}),
    },
    select: {
      id: true,
      name: true,
      city: true,
      cuisine: true,
      rating: true,
      priceBand: true,
      lat: true,
      lng: true,
      isOpen: true,
      openHours: true,
      description: true,
      hasUntrustedInjectionFlag: true,
      dishes: {
        where: { available: true },
        select: {
          id: true,
          restaurantId: true,
          name: true,
          vegType: true,
          jainFriendly: true,
          spiceLevel: true,
          allergens: true,
          allergenNotice: true,
          price: true,
          prepMinutes: true,
          rating: true,
          available: true,
        },
      },
    },
  });

  const normalizedRecords: DiscoveryRestaurantRecord[] = dbRows.map((r) => ({
    ...r,
    city: r.city as DatasetCity,
    dishes: r.dishes.map((d) => ({
      ...d,
      vegType: d.vegType as DishVegType,
    })),
  }));

  return filterAndRankRestaurants(normalizedRecords, parsed, userCtx);
}

/**
 * Retrieves detailed restaurant profile, schedule, operational status, and deterministic ETA.
 * Powers GET /api/restaurants/:id.
 */
export async function getRestaurantById(
  restaurantId: string,
  options: {
    userId?: string;
    userContext?: DiscoveryUserContext;
    lat?: number;
    lng?: number;
  } = {},
): Promise<RestaurantDetailResult> {
  const rest = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: {
      id: true,
      name: true,
      city: true,
      cuisine: true,
      rating: true,
      priceBand: true,
      lat: true,
      lng: true,
      isOpen: true,
      openHours: true,
      description: true,
      hasUntrustedInjectionFlag: true,
      status: {
        select: {
          isOpen: true,
          acceptingOrders: true,
          statusReason: true,
          busyMinutesOffset: true,
        },
      },
      hours: {
        orderBy: { dayOfWeek: "asc" },
        select: {
          dayOfWeek: true,
          openTime: true,
          closeTime: true,
          isOvernight: true,
          isClosedDay: true,
        },
      },
      dishes: {
        select: {
          id: true,
          restaurantId: true,
          name: true,
          vegType: true,
          jainFriendly: true,
          spiceLevel: true,
          allergens: true,
          price: true,
          prepMinutes: true,
          rating: true,
          available: true,
        },
      },
    },
  });

  if (!rest) {
    throw new AppError(ERROR_CODES.NOT_FOUND, `Restaurant "${restaurantId}" not found`, 404);
  }

  const userCtx = options.userContext ?? (await loadUserDiscoveryContext(options.userId));
  const city = rest.city as DatasetCity;
  const origin = resolveCustomerDeliveryOrigin({
    targetCity: city,
    queryLat: options.lat,
    queryLng: options.lng,
    userContext: userCtx,
  });
  const deliveryConfig = getDeliveryModelConfig();
  const baseEta = estimateDeliveryForCoordinates({
    preparationMinutes: 0,
    origin,
    restaurantLat: rest.lat,
    restaurantLng: rest.lng,
    config: deliveryConfig,
  });

  const dishes = rest.dishes.map((d) => ({
    ...d,
    vegType: d.vegType as DishVegType,
  }));
  const availableDishes = dishes.filter((d) => d.available);
  const excludedAllergens = normalizeAllergens(userCtx?.allergens ?? []);
  const eligibleDishes = availableDishes.filter((d) =>
    dishMatchesCriteria(d, {
      diet: userCtx?.diet,
      excludedAllergens,
    }),
  );

  const minPrepMinutes =
    availableDishes.length > 0 ? Math.min(...availableDishes.map((d) => d.prepMinutes)) : 15;
  const startingPrice =
    availableDishes.length > 0 ? Math.min(...availableDishes.map((d) => d.price)) : 0;
  const sanitized = sanitizeUntrustedDescription(rest.description);

  return {
    id: rest.id,
    name: rest.name,
    city,
    cuisine: rest.cuisine,
    rating: rest.rating,
    priceBand: rest.priceBand,
    lat: rest.lat,
    lng: rest.lng,
    isOpen: rest.isOpen,
    openHours: rest.openHours,
    description: sanitized.safeText,
    hasUntrustedInjectionFlag: Boolean(
      rest.hasUntrustedInjectionFlag || sanitized.flaggedInjection,
    ),
    distanceKm: baseEta.distanceKm,
    travelMinutes: baseEta.travelMinutes,
    minPrepMinutes,
    etaMinutes: minPrepMinutes + baseEta.travelMinutes + baseEta.handlingMinutes,
    startingPrice,
    totalDishes: dishes.length,
    eligibleDishCount: eligibleDishes.length,
    hasVegOptions: availableDishes.some((d) => d.vegType === "veg"),
    hasJainOptions: availableDishes.some((d) => d.vegType === "veg" && d.jainFriendly),
    status: rest.status ?? {
      isOpen: rest.isOpen,
      acceptingOrders: rest.isOpen,
      statusReason: rest.isOpen ? null : "Currently closed",
      busyMinutesOffset: 0,
    },
    hours: rest.hours,
    etaModel: baseEta.etaModel,
  };
}
