import type { Prisma } from "@prisma/client";
import type { DatasetCity, DietType } from "@twiggy/contracts";
import { normalizeAllergens } from "@twiggy/shared";
import { prisma } from "../client";
import {
  buildPaginationMeta,
  normalizePagination,
  type PaginatedResult,
  type PaginationInput,
} from "../pagination";

export interface OptimizedRestaurantSearchFilter {
  city?: DatasetCity;
  query?: string;
  cuisine?: string;
  openOnly?: boolean;
  minRating?: number;
  maxPriceBand?: number;
  diet?: DietType;
  excludedAllergens?: readonly string[];
  maxDishPrice?: number;
  minSpiceLevel?: number;
  maxSpiceLevel?: number;
  sortBy?: "rating_desc" | "price_asc" | "name_asc";
}

/**
 * Translates user dietary profile into an index-backed Prisma DishWhereInput.
 * Uses composite index `dishes (veg_type, jain_friendly)` and never infers Jain from veg.
 */
export function buildDishDietaryWhere(diet?: DietType): Prisma.DishWhereInput {
  if (!diet || diet === "nonveg") {
    return {};
  }
  if (diet === "jain") {
    return { vegType: "veg", jainFriendly: true };
  }
  if (diet === "veg") {
    return { vegType: "veg" };
  }
  // eggetarian: allows veg + egg, hard-blocks nonveg
  return { vegType: { in: ["veg", "egg"] } };
}

/**
 * Translates user allergens (with alias normalization) into a PostgreSQL GIN-backed
 * array-exclusion clause (`NOT (allergens && ARRAY[...])`).
 */
export function buildDishAllergenExclusionWhere(
  excludedAllergens?: readonly string[],
): Prisma.DishWhereInput {
  if (!excludedAllergens || excludedAllergens.length === 0) {
    return {};
  }
  const normalized = normalizeAllergens(excludedAllergens);
  if (normalized.length === 0) {
    return {};
  }
  return {
    NOT: {
      allergens: {
        hasSome: normalized,
      },
    },
  };
}

/**
 * Builds an index-friendly Dish filter combining availability, diet, allergen exclusion,
 * price cap, spice range (0..5), and optional free-text search.
 */
export function buildEligibleDishWhere(filter: {
  diet?: DietType;
  excludedAllergens?: readonly string[];
  maxDishPrice?: number;
  minSpiceLevel?: number;
  maxSpiceLevel?: number;
  query?: string;
}): Prisma.DishWhereInput {
  const andClauses: Prisma.DishWhereInput[] = [{ available: true }];

  const dietWhere = buildDishDietaryWhere(filter.diet);
  if (Object.keys(dietWhere).length > 0) {
    andClauses.push(dietWhere);
  }

  const allergenWhere = buildDishAllergenExclusionWhere(filter.excludedAllergens);
  if (Object.keys(allergenWhere).length > 0) {
    andClauses.push(allergenWhere);
  }

  if (filter.maxDishPrice !== undefined) {
    andClauses.push({ price: { lte: filter.maxDishPrice } });
  }

  if (filter.minSpiceLevel !== undefined || filter.maxSpiceLevel !== undefined) {
    andClauses.push({
      spiceLevel: {
        ...(filter.minSpiceLevel !== undefined ? { gte: filter.minSpiceLevel } : {}),
        ...(filter.maxSpiceLevel !== undefined ? { lte: filter.maxSpiceLevel } : {}),
      },
    });
  }

  if (filter.query && filter.query.trim().length > 0) {
    andClauses.push({
      name: { contains: filter.query.trim(), mode: "insensitive" },
    });
  }

  return andClauses.length === 1 ? (andClauses[0] as Prisma.DishWhereInput) : { AND: andClauses };
}

/**
 * Builds a single optimized RestaurantWhereInput pushing city, openOnly, cuisine,
 * rating, priceBand, text search, and eligible-dish existence directly into PostgreSQL.
 */
export function buildRestaurantSearchWhere(
  filter: OptimizedRestaurantSearchFilter,
): Prisma.RestaurantWhereInput {
  const where: Prisma.RestaurantWhereInput = {};

  if (filter.city) {
    where.city = filter.city;
  }
  if (filter.openOnly !== false) {
    where.isOpen = true;
  }
  if (filter.cuisine && filter.cuisine.trim().length > 0) {
    where.cuisine = { equals: filter.cuisine.trim(), mode: "insensitive" };
  }
  if (filter.minRating !== undefined) {
    where.rating = { gte: filter.minRating };
  }
  if (filter.maxPriceBand !== undefined) {
    where.priceBand = { lte: filter.maxPriceBand };
  }

  const hasDishFilter =
    Boolean(filter.diet && filter.diet !== "nonveg") ||
    Boolean(filter.excludedAllergens && filter.excludedAllergens.length > 0) ||
    filter.maxDishPrice !== undefined ||
    filter.minSpiceLevel !== undefined ||
    filter.maxSpiceLevel !== undefined;

  const eligibleDishWhere = buildEligibleDishWhere({
    diet: filter.diet,
    excludedAllergens: filter.excludedAllergens,
    maxDishPrice: filter.maxDishPrice,
    minSpiceLevel: filter.minSpiceLevel,
    maxSpiceLevel: filter.maxSpiceLevel,
  });

  if (filter.query && filter.query.trim().length > 0) {
    const q = filter.query.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { cuisine: { contains: q, mode: "insensitive" } },
      {
        dishes: {
          some: {
            AND: [eligibleDishWhere, { name: { contains: q, mode: "insensitive" } }],
          },
        },
      },
    ];
  } else if (hasDishFilter) {
    where.dishes = { some: eligibleDishWhere };
  }

  return where;
}

export function buildRestaurantOrderBy(
  sortBy: OptimizedRestaurantSearchFilter["sortBy"] = "rating_desc",
): Prisma.RestaurantOrderByWithRelationInput[] {
  if (sortBy === "price_asc") {
    return [{ priceBand: "asc" }, { rating: "desc" }, { id: "asc" }];
  }
  if (sortBy === "name_asc") {
    return [{ name: "asc" }, { id: "asc" }];
  }
  return [{ rating: "desc" }, { id: "asc" }];
}

/**
 * Executes paginated, index-backed restaurant discovery with explicit column selection
 * (eliminating N+1 queries and avoiding unnecessary payload bloat).
 */
export async function searchRestaurantsOptimized(
  filter: OptimizedRestaurantSearchFilter,
  paginationInput: PaginationInput = {},
) {
  const pg = normalizePagination(paginationInput);
  const where = buildRestaurantSearchWhere(filter);
  const eligibleDishWhere = buildEligibleDishWhere({
    diet: filter.diet,
    excludedAllergens: filter.excludedAllergens,
    maxDishPrice: filter.maxDishPrice,
    minSpiceLevel: filter.minSpiceLevel,
    maxSpiceLevel: filter.maxSpiceLevel,
  });

  const [total, items] = await Promise.all([
    prisma.restaurant.count({ where }),
    prisma.restaurant.findMany({
      where,
      orderBy: buildRestaurantOrderBy(filter.sortBy),
      skip: pg.skip,
      take: pg.take,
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
          where: eligibleDishWhere,
          orderBy: [{ price: "asc" }, { prepMinutes: "asc" }],
          take: 5,
          select: {
            id: true,
            name: true,
            vegType: true,
            jainFriendly: true,
            spiceLevel: true,
            allergens: true,
            allergenNotice: true,
            price: true,
            prepMinutes: true,
            rating: true,
          },
        },
      },
    }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, pg.page, pg.limit),
  } satisfies PaginatedResult<(typeof items)[number]>;
}

/**
 * Retrieves a restaurant's menu in a single indexed query (dishes[restaurant_id, available])
 * ordered deterministically by dish.id so duplicate names remain stable.
 */
export async function getRestaurantMenuOptimized(restaurantId: string) {
  return prisma.restaurant.findUnique({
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
}

/**
 * Paginated user order history scoped strictly by userId using `orders (user_id, placed_at)`.
 */
export async function listUserOrdersPaginated(
  userId: string,
  paginationInput: PaginationInput = {},
) {
  const pg = normalizePagination(paginationInput);
  const where: Prisma.OrderWhereInput = { userId };

  const [total, items] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: [{ placedAt: "desc" }, { id: "desc" }],
      skip: pg.skip,
      take: pg.take,
      select: {
        id: true,
        restaurantId: true,
        status: true,
        subtotal: true,
        deliveryFee: true,
        total: true,
        estimatedMinutes: true,
        deliveryAddress: true,
        placedAt: true,
        cancelledAt: true,
        restaurant: {
          select: { id: true, name: true, city: true, cuisine: true },
        },
        items: {
          select: {
            id: true,
            dishId: true,
            dishName: true,
            vegType: true,
            unitPrice: true,
            quantity: true,
            lineTotal: true,
          },
        },
      },
    }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, pg.page, pg.limit),
  } satisfies PaginatedResult<(typeof items)[number]>;
}
