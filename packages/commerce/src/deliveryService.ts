import {
  CITY_CENTROIDS,
  DEFAULT_DELIVERY_HANDLING_MINUTES,
  DEFAULT_DELIVERY_SPEED_KMH,
  DeliveryEstimateQuerySchema,
  ERROR_CODES,
  type DatasetCity,
  type DeliveryEtaModel,
  type DeliveryOriginSource,
} from "@twiggy/contracts";
import { prisma } from "@twiggy/database";
import { AppError, calculateDeliveryEtaMinutes, formatDeliveryEtaFormula } from "@twiggy/shared";

export interface DeliveryModelConfig {
  speedKmh: number;
  handlingMinutes: number;
}

export interface DeliveryOriginContext {
  city?: DatasetCity;
  lat?: number;
  lng?: number;
}

export interface ResolvedDeliveryOrigin {
  lat: number;
  lng: number;
  city: DatasetCity;
  source: DeliveryOriginSource;
}

export interface DeliveryEtaBreakdown {
  preparationMinutes: number;
  distanceKm: number;
  travelMinutes: number;
  handlingMinutes: number;
  etaMinutes: number;
  estimatedArrivalAt: string;
  etaModel: DeliveryEtaModel;
}

export interface RestaurantDeliveryEstimateResult {
  restaurant: {
    id: string;
    name: string;
    city: DatasetCity;
    lat: number;
    lng: number;
    isOpen: boolean;
    openHours: string;
  };
  dishesConsidered: Array<{
    id: string;
    name: string;
    prepMinutes: number;
  }>;
  prepAggregationRule: "max_parallel_prep" | "restaurant_min_prep";
  preparationMinutes: number;
  distanceKm: number;
  travelMinutes: number;
  handlingMinutes: number;
  etaMinutes: number;
  estimatedArrivalAt: string;
  etaModel: DeliveryEtaModel;
}

/**
 * Reads consistent environment-backed delivery estimation parameters shared across
 * discovery filtering, menu ETA display, delivery estimate endpoint, and checkout.
 */
export function getDeliveryModelConfig(): DeliveryModelConfig {
  const rawSpeed = Number(process.env.DELIVERY_SPEED_KMH ?? DEFAULT_DELIVERY_SPEED_KMH);
  const rawHandling = Number(
    process.env.DELIVERY_HANDLING_MINUTES ?? DEFAULT_DELIVERY_HANDLING_MINUTES,
  );

  const speedKmh =
    Number.isFinite(rawSpeed) && rawSpeed > 0 && rawSpeed <= 80
      ? rawSpeed
      : DEFAULT_DELIVERY_SPEED_KMH;
  const handlingMinutes =
    Number.isFinite(rawHandling) && rawHandling >= 0 && rawHandling <= 30
      ? Math.round(rawHandling)
      : DEFAULT_DELIVERY_HANDLING_MINUTES;

  return { speedKmh, handlingMinutes };
}

/**
 * Deterministic 3-tier customer delivery origin lookup:
 *   1. Explicit query coordinates (lat + lng)
 *   2. Authenticated user's saved profile/default address coordinates (when matching target city)
 *   3. Deterministic 6-city centroid lookup (CITY_CENTROIDS[city])
 */
export function resolveCustomerDeliveryOrigin(input: {
  targetCity?: DatasetCity;
  queryLat?: number;
  queryLng?: number;
  userContext?: DeliveryOriginContext;
}): ResolvedDeliveryOrigin {
  const resolvedCity: DatasetCity = input.targetCity ?? input.userContext?.city ?? "Bengaluru";

  if (input.queryLat !== undefined && input.queryLng !== undefined) {
    return {
      lat: input.queryLat,
      lng: input.queryLng,
      city: resolvedCity,
      source: "explicit_coords",
    };
  }

  if (
    input.userContext?.lat !== undefined &&
    input.userContext?.lng !== undefined &&
    (!input.targetCity || input.targetCity === input.userContext.city)
  ) {
    return {
      lat: input.userContext.lat,
      lng: input.userContext.lng,
      city: input.userContext.city ?? resolvedCity,
      source: "user_profile",
    };
  }

  const centroid = CITY_CENTROIDS[resolvedCity];
  return {
    lat: centroid.lat,
    lng: centroid.lng,
    city: resolvedCity,
    source: "city_centroid",
  };
}

/**
 * Aggregates preparation time for a multi-item cart/order from a single restaurant.
 * Kitchen stations prepare dishes concurrently -> max(prepMinutes), never sequential sum.
 */
export function aggregatePreparationMinutes(prepMinutesList: readonly number[]): number {
  const valid = prepMinutesList.filter((m) => Number.isFinite(m) && m > 0);
  if (valid.length === 0) return 0;
  return Math.max(...valid.map((m) => Math.round(m)));
}

/**
 * Pure deterministic ETA estimator:
 *   ETA = PreparationTime + TravelTime (+ optional fixed handlingMinutes)
 */
export function estimateDeliveryForCoordinates(input: {
  preparationMinutes: number;
  origin: ResolvedDeliveryOrigin;
  restaurantLat: number;
  restaurantLng: number;
  config?: Partial<DeliveryModelConfig>;
  now?: Date;
}): DeliveryEtaBreakdown {
  const envCfg = getDeliveryModelConfig();
  const speedKmh = input.config?.speedKmh ?? envCfg.speedKmh;
  const handlingMinutes = input.config?.handlingMinutes ?? envCfg.handlingMinutes;

  const calc = calculateDeliveryEtaMinutes(
    input.preparationMinutes,
    input.origin.lat,
    input.origin.lng,
    input.restaurantLat,
    input.restaurantLng,
    speedKmh,
    handlingMinutes,
  );

  const now = input.now ?? new Date();
  const estimatedArrivalAt = new Date(now.getTime() + calc.etaMinutes * 60_000).toISOString();

  return {
    preparationMinutes: Math.max(0, Math.round(input.preparationMinutes)),
    distanceKm: calc.distanceKm,
    travelMinutes: calc.travelMinutes,
    handlingMinutes: calc.handlingMinutes,
    etaMinutes: calc.etaMinutes,
    estimatedArrivalAt,
    etaModel: {
      speedKmh,
      handlingMinutes: calc.handlingMinutes,
      formula: formatDeliveryEtaFormula(speedKmh, calc.handlingMinutes),
      originSource: input.origin.source,
      originLat: input.origin.lat,
      originLng: input.origin.lng,
    },
  };
}

async function loadUserDeliveryOriginContext(
  userId?: string,
): Promise<DeliveryOriginContext | undefined> {
  if (!userId) return undefined;
  const profile = await prisma.userProfile.findUnique({
    where: { userId },
    select: { city: true, lat: true, lng: true },
  });
  if (!profile) return undefined;
  return {
    city: profile.city as DatasetCity,
    lat: profile.lat,
    lng: profile.lng,
  };
}

/**
 * Database-backed delivery estimator powering GET /api/delivery/estimate, cart previews,
 * and checkout order ETA snapshots.
 */
export async function estimateDeliveryForRestaurant(
  rawQuery: unknown,
  options: {
    userId?: string;
    userContext?: DeliveryOriginContext;
    config?: Partial<DeliveryModelConfig>;
    now?: Date;
  } = {},
): Promise<RestaurantDeliveryEstimateResult> {
  const parsed = DeliveryEstimateQuerySchema.parse(rawQuery);

  const rest = await prisma.restaurant.findUnique({
    where: { id: parsed.restaurantId },
    select: {
      id: true,
      name: true,
      city: true,
      lat: true,
      lng: true,
      isOpen: true,
      openHours: true,
      dishes: {
        where:
          parsed.dishIds && parsed.dishIds.length > 0
            ? { id: { in: parsed.dishIds } }
            : { available: true },
        orderBy: [{ prepMinutes: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          prepMinutes: true,
        },
      },
    },
  });

  if (!rest) {
    throw new AppError(ERROR_CODES.NOT_FOUND, `Restaurant "${parsed.restaurantId}" not found`, 404);
  }

  if (parsed.dishIds && parsed.dishIds.length > 0) {
    const foundIds = new Set(rest.dishes.map((d) => d.id));
    const missing = parsed.dishIds.filter((id) => !foundIds.has(id));
    if (missing.length > 0) {
      throw new AppError(
        ERROR_CODES.NOT_FOUND,
        `Dish(es) not found at restaurant "${rest.id}": ${missing.join(", ")}`,
        404,
      );
    }
  }

  const userCtx = options.userContext ?? (await loadUserDeliveryOriginContext(options.userId));
  const targetCity = parsed.city ?? (rest.city as DatasetCity);
  const origin = resolveCustomerDeliveryOrigin({
    targetCity,
    queryLat: parsed.lat,
    queryLng: parsed.lng,
    userContext: userCtx,
  });

  let dishesConsidered: Array<{ id: string; name: string; prepMinutes: number }>;
  let preparationMinutes: number;
  let prepAggregationRule: "max_parallel_prep" | "restaurant_min_prep";

  if (parsed.dishIds && parsed.dishIds.length > 0) {
    dishesConsidered = rest.dishes;
    preparationMinutes = aggregatePreparationMinutes(rest.dishes.map((d) => d.prepMinutes));
    prepAggregationRule = "max_parallel_prep";
  } else {
    const fastestDish = rest.dishes[0];
    dishesConsidered = fastestDish ? [fastestDish] : [];
    preparationMinutes = fastestDish ? fastestDish.prepMinutes : 15;
    prepAggregationRule = "restaurant_min_prep";
  }

  const breakdown = estimateDeliveryForCoordinates({
    preparationMinutes,
    origin,
    restaurantLat: rest.lat,
    restaurantLng: rest.lng,
    config: options.config,
    now: options.now,
  });

  return {
    restaurant: {
      id: rest.id,
      name: rest.name,
      city: rest.city as DatasetCity,
      lat: rest.lat,
      lng: rest.lng,
      isOpen: rest.isOpen,
      openHours: rest.openHours,
    },
    dishesConsidered,
    prepAggregationRule,
    ...breakdown,
  };
}
