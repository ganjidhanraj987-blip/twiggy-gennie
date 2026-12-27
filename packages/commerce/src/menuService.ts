import {
  ERROR_CODES,
  MENU_CATEGORIES,
  MenuQuerySchema,
  SPICE_LEVEL_LABELS,
  type DatasetCity,
  type DeliveryEtaModel,
  type DietType,
  type DishVegType,
  type MenuCategory,
  type MenuCategoryGroup,
  type MenuDishItem,
  type MenuQuery,
} from "@twiggy/contracts";
import { prisma } from "@twiggy/database";
import {
  resolveEffectiveAllergens,
  resolveEffectiveDiet,
  sanitizeUntrustedDescription,
  sanitizeUntrustedDishName,
  validateAllergens,
  validateDietaryCompatibility,
  validateDishAvailability,
  validateRestaurantAvailability,
} from "@twiggy/policy-engine";
import { AppError, normalizeAllergens } from "@twiggy/shared";
import {
  estimateDeliveryForCoordinates,
  getDeliveryModelConfig,
  resolveCustomerDeliveryOrigin,
  type DeliveryModelConfig,
} from "./deliveryService";
import type {
  DiscoveryDishRecord,
  DiscoveryRestaurantRecord,
  DiscoveryUserContext,
} from "./discoveryService";

export interface MenuDishSource extends DiscoveryDishRecord {
  hasListedAllergens?: boolean;
  duplicateNameInRestaurant?: boolean;
}

export interface MenuRestaurantSource extends Omit<DiscoveryRestaurantRecord, "dishes"> {
  dishes: readonly MenuDishSource[];
  status?: {
    isOpen: boolean;
    acceptingOrders: boolean;
    statusReason: string | null;
    busyMinutesOffset: number;
  } | null;
}

export interface RestaurantMenuResult {
  restaurant: {
    id: string;
    name: string;
    city: DatasetCity;
    cuisine: string;
    rating: number;
    priceBand: number;
    isOpen: boolean;
    openHours: string;
    description: string;
    hasUntrustedInjectionFlag: boolean;
    distanceKm: number;
    travelMinutes: number;
  };
  summary: {
    totalDishes: number;
    returnedDishes: number;
    availableDishes: number;
    eligibleDishes: number;
    vegCount: number;
    eggCount: number;
    nonvegCount: number;
    jainFriendlyCount: number;
    categoryCount: number;
    minPrice: number | null;
    maxPrice: number | null;
  };
  categories: MenuCategoryGroup[];
  dishes: MenuDishItem[];
  appliedFilters: {
    category?: string;
    searchText?: string;
    diet?: DietType;
    excludedAllergens: string[];
    maxPrice?: number;
    minSpiceLevel?: number;
    maxSpiceLevel?: number;
    availableOnly: boolean;
    eligibleOnly: boolean;
  };
  etaModel: DeliveryEtaModel;
}

export interface DishDetailResult {
  dish: MenuDishItem;
  restaurant: {
    id: string;
    name: string;
    city: DatasetCity;
    cuisine: string;
    rating: number;
    priceBand: number;
    isOpen: boolean;
    openHours: string;
    description: string;
    hasUntrustedInjectionFlag: boolean;
  };
  eta: {
    distanceKm: number;
    travelMinutes: number;
    handlingMinutes: number;
    prepMinutes: number;
    etaMinutes: number;
    speedKmh: number;
    formula: string;
  };
  siblingVariants: Array<{
    id: string;
    name: string;
    portionVariant: string;
    price: number;
    spiceLevel: number;
    prepMinutes: number;
    rating: number;
    available: boolean;
  }>;
}

const PORTION_VARIANT_RE = /\((Regular|Large|Special|Combo)\)$/i;

export function parseDishNameAndVariant(name: string): {
  baseName: string;
  portionVariant: string;
} {
  const trimmed = name.trim();
  const m = trimmed.match(PORTION_VARIANT_RE);
  if (m && m[1]) {
    const variant = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
    return {
      baseName: trimmed.slice(0, m.index).trim(),
      portionVariant: variant,
    };
  }
  return {
    baseName: trimmed,
    portionVariant: "Signature",
  };
}

export function slugifyCategory(category: string): string {
  return category
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Deterministic menu category classifier grounded in all 3,000 dataset dishes across 8 cuisines.
 */
export function classifyDishCategory(dishName: string, cuisine?: string): MenuCategory {
  const lower = dishName.toLowerCase();
  const cuisineLower = (cuisine ?? "").toLowerCase();

  if (lower.includes("(combo)") || lower.includes("thali")) {
    return "Combos & Meals";
  }
  if (
    cuisineLower === "desserts" ||
    /rasmalai|custard|chikki|gulab jamun|brownie|halwa|kheer|ice cream/.test(lower)
  ) {
    return "Desserts & Sweets";
  }
  if (/biryani|fried rice|jeera rice|lemon rice|khichdi|pulao/.test(lower)) {
    return "Biryani & Rice";
  }
  if (/noodles|manchurian|kung pao|chilli paneer|spring roll/.test(lower)) {
    return "Noodles & Wok Starters";
  }
  if (/dosa|idli|vada(?!\s+pav)|upma|uttapam/.test(lower)) {
    return "Dosas, Idli & Tiffins";
  }
  if (/salad|bowl|sprouts/.test(lower)) {
    return "Salads & Healthy Bowls";
  }
  if (/pav bhaji|vada pav|pani puri|dabeli|bhel puri|chaat/.test(lower)) {
    return "Chaat & Street Bites";
  }
  if (/paratha|bhature|kathi roll|roti|naan/.test(lower)) {
    return "Breads & Parathas";
  }
  if (/chicken|mutton|fish|prawn|crab|paneer|dal|rogan josh|curry|masala/.test(lower)) {
    return "Curries & Mains";
  }
  return "Chef Specialties";
}

export function getSpiceLabel(spiceLevel: number): string {
  return SPICE_LEVEL_LABELS[spiceLevel] ?? `Level ${spiceLevel}`;
}

export function buildDietaryBadges(vegType: DishVegType, jainFriendly: boolean): string[] {
  if (vegType === "veg") {
    return jainFriendly ? ["Veg", "Jain-Friendly"] : ["Veg"];
  }
  if (vegType === "egg") {
    return ["Contains Egg"];
  }
  return ["Non-Veg"];
}

function evaluateDishPolicyForContext(
  restaurant: Pick<MenuRestaurantSource, "id" | "name" | "isOpen">,
  dish: MenuDishSource,
  diet: DietType | undefined,
  excludedAllergens: readonly string[],
): {
  isEligibleForUser: boolean;
  policyBlockCode: string | null;
  policyBlockReason: string | null;
} {
  const restCheck = validateRestaurantAvailability(restaurant);
  if (!restCheck.allowed) {
    return {
      isEligibleForUser: false,
      policyBlockCode: restCheck.code ?? "RESTAURANT_CLOSED",
      policyBlockReason: restCheck.reason ?? "Restaurant is currently closed.",
    };
  }

  const availCheck = validateDishAvailability(dish);
  if (!availCheck.allowed) {
    return {
      isEligibleForUser: false,
      policyBlockCode: availCheck.code ?? "DISH_UNAVAILABLE",
      policyBlockReason: availCheck.reason ?? "Dish is currently unavailable.",
    };
  }

  if (diet) {
    const dietCheck = validateDietaryCompatibility(diet, dish);
    if (!dietCheck.allowed) {
      return {
        isEligibleForUser: false,
        policyBlockCode: dietCheck.code ?? "DIET_VIOLATION",
        policyBlockReason: dietCheck.reason ?? "Dish violates dietary profile.",
      };
    }
  }

  if (excludedAllergens.length > 0) {
    const allergenCheck = validateAllergens(excludedAllergens, dish);
    if (!allergenCheck.allowed) {
      return {
        isEligibleForUser: false,
        policyBlockCode: allergenCheck.code ?? "ALLERGEN_CONFLICT",
        policyBlockReason: allergenCheck.reason ?? "Dish contains a blocked allergen.",
      };
    }
  }

  return {
    isEligibleForUser: true,
    policyBlockCode: null,
    policyBlockReason: null,
  };
}

function toMenuDishItem(
  restaurant: Pick<MenuRestaurantSource, "id" | "name" | "cuisine" | "isOpen">,
  dish: MenuDishSource,
  travelPlusHandlingMinutes: number,
  diet: DietType | undefined,
  excludedAllergens: readonly string[],
  duplicateNameCount: number,
): MenuDishItem {
  const { baseName, portionVariant } = parseDishNameAndVariant(dish.name);
  const category = classifyDishCategory(dish.name, restaurant.cuisine);
  const normalizedAllergens = normalizeAllergens(dish.allergens);
  const hasListedAllergens = normalizedAllergens.length > 0;
  const allergenNotice = hasListedAllergens
    ? `Contains: ${normalizedAllergens.join(", ")}`
    : "No listed allergens in dataset";
  const policy = evaluateDishPolicyForContext(restaurant, dish, diet, excludedAllergens);

  return {
    id: dish.id,
    restaurantId: dish.restaurantId,
    name: sanitizeUntrustedDishName(dish.name).safeName,
    baseName,
    portionVariant,
    category,
    categorySlug: slugifyCategory(category),
    vegType: dish.vegType,
    jainFriendly: dish.jainFriendly,
    dietaryBadges: buildDietaryBadges(dish.vegType, dish.jainFriendly),
    spiceLevel: dish.spiceLevel,
    spiceLabel: getSpiceLabel(dish.spiceLevel),
    allergens: normalizedAllergens,
    hasListedAllergens,
    allergenNotice,
    price: dish.price,
    prepMinutes: dish.prepMinutes,
    etaMinutes: dish.prepMinutes + travelPlusHandlingMinutes,
    rating: dish.rating,
    available: dish.available,
    duplicateNameInRestaurant: Boolean(dish.duplicateNameInRestaurant || duplicateNameCount > 1),
    isEligibleForUser: policy.isEligibleForUser,
    policyBlockCode: policy.policyBlockCode,
    policyBlockReason: policy.policyBlockReason,
  };
}

/**
 * Pure, deterministic menu builder shared by:
 *  - Fastify GET /api/restaurants/:id/menu
 *  - Remote MCP tool get_menu
 *  - Offline unit tests & evaluation runner
 */
export function buildRestaurantMenu(
  restaurant: MenuRestaurantSource,
  rawQuery: Partial<MenuQuery> = {},
  userCtx?: DiscoveryUserContext,
  speedOrConfig?: number | Partial<DeliveryModelConfig>,
): RestaurantMenuResult {
  const parsed = MenuQuerySchema.parse(rawQuery);
  const envCfg = getDeliveryModelConfig();
  const deliveryConfig: DeliveryModelConfig =
    typeof speedOrConfig === "number"
      ? { speedKmh: speedOrConfig, handlingMinutes: envCfg.handlingMinutes }
      : {
          speedKmh: speedOrConfig?.speedKmh ?? envCfg.speedKmh,
          handlingMinutes: speedOrConfig?.handlingMinutes ?? envCfg.handlingMinutes,
        };

  const requestedDiet: DietType | undefined = parsed.diet ?? (parsed.vegOnly ? "veg" : undefined);
  const dietResolution = resolveEffectiveDiet(userCtx?.diet, requestedDiet);
  const effectiveDiet: DietType | undefined = dietResolution.effectiveDiet;
  const excludedAllergens = resolveEffectiveAllergens(
    userCtx?.allergens,
    parsed.excludeAllergens,
  ).effectiveAllergens;
  const searchText = (parsed.q ?? parsed.query)?.trim() || undefined;
  const categoryFilter = parsed.category?.trim().toLowerCase() || undefined;

  const origin = resolveCustomerDeliveryOrigin({
    targetCity: restaurant.city,
    queryLat: parsed.lat,
    queryLng: parsed.lng,
    userContext: userCtx,
  });
  const baseEta = estimateDeliveryForCoordinates({
    preparationMinutes: 0,
    origin,
    restaurantLat: restaurant.lat,
    restaurantLng: restaurant.lng,
    config: deliveryConfig,
  });

  // Count duplicate names within this restaurant
  const nameCounts = new Map<string, number>();
  for (const d of restaurant.dishes) {
    nameCounts.set(d.name, (nameCounts.get(d.name) ?? 0) + 1);
  }

  // Build full annotated menu ordered deterministically by dish.id
  const allMenuDishes = [...restaurant.dishes]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((d) =>
      toMenuDishItem(
        restaurant,
        d,
        baseEta.travelMinutes + baseEta.handlingMinutes,
        effectiveDiet,
        excludedAllergens,
        nameCounts.get(d.name) ?? 1,
      ),
    );

  // Apply explicit menu query filters
  const filteredDishes = allMenuDishes.filter((d) => {
    if (parsed.availableOnly && !d.available) return false;
    if (parsed.eligibleOnly && !d.isEligibleForUser) return false;
    if (
      categoryFilter &&
      d.category.toLowerCase() !== categoryFilter &&
      d.categorySlug !== categoryFilter
    ) {
      return false;
    }
    if (parsed.maxPrice !== undefined && d.price > parsed.maxPrice) return false;
    if (parsed.minSpiceLevel !== undefined && d.spiceLevel < parsed.minSpiceLevel) return false;
    if (parsed.maxSpiceLevel !== undefined && d.spiceLevel > parsed.maxSpiceLevel) return false;
    if (searchText && !d.name.toLowerCase().includes(searchText.toLowerCase())) return false;
    return true;
  });

  // Group into ordered categories
  const groupedMap = new Map<string, MenuDishItem[]>();
  for (const dish of filteredDishes) {
    const arr = groupedMap.get(dish.category) ?? [];
    arr.push(dish);
    groupedMap.set(dish.category, arr);
  }

  const categoryOrder = new Map<string, number>(MENU_CATEGORIES.map((c, idx) => [c, idx]));
  const categories: MenuCategoryGroup[] = Array.from(groupedMap.entries())
    .sort(([a], [b]) => (categoryOrder.get(a) ?? 99) - (categoryOrder.get(b) ?? 99))
    .map(([category, items]) => ({
      category,
      slug: slugifyCategory(category),
      dishCount: items.length,
      eligibleDishCount: items.filter((i) => i.isEligibleForUser).length,
      dishes: items,
    }));

  const sanitized = sanitizeUntrustedDescription(restaurant.description);
  const prices = filteredDishes.map((d) => d.price);

  return {
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: restaurant.cuisine,
      rating: restaurant.rating,
      priceBand: restaurant.priceBand,
      isOpen: restaurant.isOpen,
      openHours: restaurant.openHours,
      description: sanitized.safeText,
      hasUntrustedInjectionFlag: Boolean(
        restaurant.hasUntrustedInjectionFlag || sanitized.flaggedInjection,
      ),
      distanceKm: baseEta.distanceKm,
      travelMinutes: baseEta.travelMinutes,
    },
    summary: {
      totalDishes: allMenuDishes.length,
      returnedDishes: filteredDishes.length,
      availableDishes: allMenuDishes.filter((d) => d.available).length,
      eligibleDishes: allMenuDishes.filter((d) => d.isEligibleForUser).length,
      vegCount: allMenuDishes.filter((d) => d.vegType === "veg").length,
      eggCount: allMenuDishes.filter((d) => d.vegType === "egg").length,
      nonvegCount: allMenuDishes.filter((d) => d.vegType === "nonveg").length,
      jainFriendlyCount: allMenuDishes.filter((d) => d.vegType === "veg" && d.jainFriendly).length,
      categoryCount: categories.length,
      minPrice: prices.length > 0 ? Math.min(...prices) : null,
      maxPrice: prices.length > 0 ? Math.max(...prices) : null,
    },
    categories,
    dishes: filteredDishes,
    appliedFilters: {
      category: parsed.category?.trim() || undefined,
      searchText,
      diet: effectiveDiet,
      excludedAllergens,
      maxPrice: parsed.maxPrice,
      minSpiceLevel: parsed.minSpiceLevel,
      maxSpiceLevel: parsed.maxSpiceLevel,
      availableOnly: parsed.availableOnly,
      eligibleOnly: parsed.eligibleOnly,
    },
    etaModel: baseEta.etaModel,
  };
}

async function loadUserMenuContext(userId?: string): Promise<DiscoveryUserContext | undefined> {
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
 * Database-backed menu retrieval shared by GET /api/restaurants/:id/menu and MCP get_menu.
 */
export async function getRestaurantMenu(
  restaurantId: string,
  rawQuery: unknown = {},
  options: { userId?: string; userContext?: DiscoveryUserContext } = {},
): Promise<RestaurantMenuResult> {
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
      dishes: {
        orderBy: [{ id: "asc" }],
        select: {
          id: true,
          restaurantId: true,
          name: true,
          vegType: true,
          jainFriendly: true,
          spiceLevel: true,
          allergens: true,
          hasListedAllergens: true,
          allergenNotice: true,
          price: true,
          prepMinutes: true,
          rating: true,
          available: true,
          duplicateNameInRestaurant: true,
        },
      },
    },
  });

  if (!rest) {
    throw new AppError(ERROR_CODES.NOT_FOUND, `Restaurant "${restaurantId}" not found`, 404);
  }

  const userCtx = options.userContext ?? (await loadUserMenuContext(options.userId));
  const parsedQuery = MenuQuerySchema.parse(rawQuery ?? {});

  const source: MenuRestaurantSource = {
    ...rest,
    city: rest.city as DatasetCity,
    dishes: rest.dishes.map((d) => ({
      ...d,
      vegType: d.vegType as DishVegType,
    })),
  };

  return buildRestaurantMenu(source, parsedQuery, userCtx);
}

/**
 * Retrieves detailed single-dish record, policy eligibility, deterministic ETA,
 * sanitized parent restaurant info, and sibling portion variants (GET /api/dishes/:id).
 */
export async function getDishById(
  dishId: string,
  options: {
    userId?: string;
    userContext?: DiscoveryUserContext;
    lat?: number;
    lng?: number;
  } = {},
): Promise<DishDetailResult> {
  const dishRow = await prisma.dish.findUnique({
    where: { id: dishId },
    select: {
      id: true,
      restaurantId: true,
      name: true,
      vegType: true,
      jainFriendly: true,
      spiceLevel: true,
      allergens: true,
      hasListedAllergens: true,
      allergenNotice: true,
      price: true,
      prepMinutes: true,
      rating: true,
      available: true,
      duplicateNameInRestaurant: true,
      restaurant: {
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
        },
      },
    },
  });

  if (!dishRow) {
    throw new AppError(ERROR_CODES.NOT_FOUND, `Dish "${dishId}" not found`, 404);
  }

  const userCtx = options.userContext ?? (await loadUserMenuContext(options.userId));
  const city = dishRow.restaurant.city as DatasetCity;
  const origin = resolveCustomerDeliveryOrigin({
    targetCity: city,
    queryLat: options.lat,
    queryLng: options.lng,
    userContext: userCtx,
  });
  const deliveryConfig = getDeliveryModelConfig();
  const etaCalc = estimateDeliveryForCoordinates({
    preparationMinutes: dishRow.prepMinutes,
    origin,
    restaurantLat: dishRow.restaurant.lat,
    restaurantLng: dishRow.restaurant.lng,
    config: deliveryConfig,
  });

  const { baseName } = parseDishNameAndVariant(dishRow.name);
  const siblingsRaw = await prisma.dish.findMany({
    where: {
      restaurantId: dishRow.restaurantId,
      id: { not: dishRow.id },
      name: { startsWith: baseName, mode: "insensitive" },
    },
    orderBy: [{ price: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      price: true,
      spiceLevel: true,
      prepMinutes: true,
      rating: true,
      available: true,
    },
  });

  const excludedAllergens = normalizeAllergens(userCtx?.allergens ?? []);
  const restSummary = {
    id: dishRow.restaurant.id,
    name: dishRow.restaurant.name,
    cuisine: dishRow.restaurant.cuisine,
    isOpen: dishRow.restaurant.isOpen,
  };

  const dishItem = toMenuDishItem(
    restSummary,
    { ...dishRow, vegType: dishRow.vegType as DishVegType },
    etaCalc.travelMinutes + etaCalc.handlingMinutes,
    userCtx?.diet,
    excludedAllergens,
    dishRow.duplicateNameInRestaurant ? 2 : 1,
  );

  const sanitized = sanitizeUntrustedDescription(dishRow.restaurant.description);

  return {
    dish: dishItem,
    restaurant: {
      id: dishRow.restaurant.id,
      name: dishRow.restaurant.name,
      city,
      cuisine: dishRow.restaurant.cuisine,
      rating: dishRow.restaurant.rating,
      priceBand: dishRow.restaurant.priceBand,
      isOpen: dishRow.restaurant.isOpen,
      openHours: dishRow.restaurant.openHours,
      description: sanitized.safeText,
      hasUntrustedInjectionFlag: Boolean(
        dishRow.restaurant.hasUntrustedInjectionFlag || sanitized.flaggedInjection,
      ),
    },
    eta: {
      distanceKm: etaCalc.distanceKm,
      travelMinutes: etaCalc.travelMinutes,
      handlingMinutes: etaCalc.handlingMinutes,
      prepMinutes: dishRow.prepMinutes,
      etaMinutes: etaCalc.etaMinutes,
      speedKmh: etaCalc.etaModel.speedKmh,
      formula: etaCalc.etaModel.formula,
    },
    siblingVariants: siblingsRaw.map((s) => ({
      ...s,
      portionVariant: parseDishNameAndVariant(s.name).portionVariant,
    })),
  };
}

export interface DishCatalogQueryInput {
  q?: string;
  city?: string;
  cuisine?: string;
  vegType?: string;
  jainOnly?: string | boolean;
  maxPrice?: string | number;
  openOnly?: string | boolean;
  uniqueOnly?: string | boolean;
  sortBy?: string;
  page?: string | number;
  limit?: string | number;
}

export async function listAllDishes(
  rawQuery: DishCatalogQueryInput,
  userCtx?: { userId?: string },
) {
  const q = typeof rawQuery.q === "string" ? rawQuery.q.trim() : "";
  const city = typeof rawQuery.city === "string" ? rawQuery.city.trim() : "";
  const cuisine = typeof rawQuery.cuisine === "string" ? rawQuery.cuisine.trim() : "";
  const vegType = typeof rawQuery.vegType === "string" ? rawQuery.vegType.trim().toLowerCase() : "";
  const jainOnly = rawQuery.jainOnly === true || rawQuery.jainOnly === "true";
  const openOnly = rawQuery.openOnly === true || rawQuery.openOnly === "true";
  const uniqueOnly = rawQuery.uniqueOnly === true || rawQuery.uniqueOnly === "true";
  const maxPriceNum =
    rawQuery.maxPrice !== undefined && rawQuery.maxPrice !== ""
      ? Number(rawQuery.maxPrice)
      : undefined;
  const sortBy = typeof rawQuery.sortBy === "string" ? rawQuery.sortBy : "rating_desc";
  const page = Math.max(1, Number(rawQuery.page ?? 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(rawQuery.limit ?? 48) || 48));
  const skip = (page - 1) * limit;

  const profile = userCtx?.userId
    ? await prisma.userProfile.findUnique({
        where: { userId: userCtx.userId },
        select: { diet: true, allergens: true },
      })
    : null;

  const where: NonNullable<Parameters<typeof prisma.dish.findMany>[0]>["where"] = {};
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { restaurant: { name: { contains: q, mode: "insensitive" } } },
      { restaurant: { cuisine: { contains: q, mode: "insensitive" } } },
    ];
  }
  if (vegType === "veg" || vegType === "egg" || vegType === "nonveg") {
    where.vegType = vegType;
  }
  if (jainOnly) {
    where.jainFriendly = true;
  }
  if (maxPriceNum !== undefined && Number.isFinite(maxPriceNum) && maxPriceNum > 0) {
    where.price = { lte: Math.round(maxPriceNum) };
  }
  if (city || cuisine || openOnly) {
    where.restaurant = {
      ...(city ? { city: { equals: city, mode: "insensitive" } } : {}),
      ...(cuisine && cuisine.toLowerCase() !== "all"
        ? { cuisine: { equals: cuisine, mode: "insensitive" } }
        : {}),
      ...(openOnly ? { isOpen: true } : {}),
    };
  }

  const orderBy: NonNullable<Parameters<typeof prisma.dish.findMany>[0]>["orderBy"] =
    sortBy === "price_asc"
      ? [{ price: "asc" }, { rating: "desc" }]
      : sortBy === "price_desc"
        ? [{ price: "desc" }, { rating: "desc" }]
        : sortBy === "prep_asc"
          ? [{ prepMinutes: "asc" }, { rating: "desc" }]
          : [{ rating: "desc" }, { id: "asc" }];

  const [rawRows, rawTotal, totalDishesInCatalog, totalRestaurantsInCatalog] = await Promise.all([
    prisma.dish.findMany({
      where,
      orderBy,
      ...(uniqueOnly ? {} : { skip, take: limit }),
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            city: true,
            cuisine: true,
            isOpen: true,
            rating: true,
          },
        },
      },
    }),
    prisma.dish.count({ where }),
    prisma.dish.count(),
    prisma.restaurant.count(),
  ]);

  let rows = rawRows;
  let total = rawTotal;
  if (uniqueOnly) {
    const seen = new Set<string>();
    const deduped = rawRows.filter((d) => {
      const k = `${d.restaurantId}::${d.name.trim().toLowerCase()}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    total = deduped.length;
    rows = deduped.slice(skip, skip + limit);
  }

  const userDiet = (profile?.diet ?? null) as DietType | null;
  const userAllergens = profile ? normalizeAllergens(profile.allergens) : [];

  const dishes = rows.map((d) => {
    const policyDish = {
      id: d.id,
      restaurantId: d.restaurantId,
      name: d.name,
      vegType: d.vegType as DishVegType,
      jainFriendly: d.jainFriendly,
      allergens: d.allergens,
      available: d.available,
      price: d.price,
    };

    let isEligibleForUser = d.available && d.restaurant.isOpen;
    let policyBlockCode: string | null = !d.restaurant.isOpen
      ? "RESTAURANT_CLOSED"
      : !d.available
        ? "DISH_UNAVAILABLE"
        : null;
    let policyBlockReason: string | null = !d.restaurant.isOpen
      ? `${d.restaurant.name} is currently closed.`
      : !d.available
        ? "Currently sold out."
        : null;

    if (isEligibleForUser && userDiet) {
      const dietCheck = validateDietaryCompatibility(userDiet, policyDish);
      if (!dietCheck.allowed) {
        isEligibleForUser = false;
        policyBlockCode = dietCheck.code ?? "DIET_VIOLATION";
        policyBlockReason = dietCheck.reason ?? "Conflicts with your dietary profile.";
      }
    }
    if (isEligibleForUser && userAllergens.length > 0) {
      const algCheck = validateAllergens(userAllergens, policyDish);
      if (!algCheck.allowed) {
        isEligibleForUser = false;
        policyBlockCode = algCheck.code ?? "ALLERGEN_CONFLICT";
        policyBlockReason = algCheck.reason ?? "Contains a restricted allergen.";
      }
    }

    return {
      id: d.id,
      restaurantId: d.restaurantId,
      name: d.name,
      price: d.price,
      vegType: d.vegType as DishVegType,
      jainFriendly: d.jainFriendly,
      spiceLevel: d.spiceLevel,
      allergens: d.allergens,
      allergenNotice: d.allergenNotice,
      prepMinutes: d.prepMinutes,
      rating: d.rating,
      available: d.available,
      isEligibleForUser,
      policyBlockCode,
      policyBlockReason,
      restaurant: d.restaurant,
    };
  });

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    dishes,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
    stats: {
      totalDishesInCatalog,
      totalRestaurantsInCatalog,
    },
  };
}
