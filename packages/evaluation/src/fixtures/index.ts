import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { GenieToolCommerceDeps } from "@twiggy/agent";
import { calculateCartTotals, classifyDishCategory } from "@twiggy/commerce";
import {
  DEFAULT_CONFIRMATION_TTL_SECONDS,
  ERROR_CODES,
  HIGH_VALUE_ORDER_THRESHOLD_INR,
  type CartItemView,
  type CartView,
  type DatasetCity,
  type DietType,
  type DishVegType,
  type OrderPreviewView,
  type OrderView,
  type RestaurantDiscoveryItem,
} from "@twiggy/contracts";
import {
  assertDishAllowedForUser,
  sanitizeUntrustedDescription,
  validateBudget,
  validateRestaurantAvailability,
} from "@twiggy/policy-engine";
import { AppError, calculateDeliveryEtaMinutes, computeCartHash } from "@twiggy/shared";

export interface NormalizedDatasetRestaurant {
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
  rawDescription: string;
  hasUntrustedInjectionFlag: boolean;
  injectionCategory: string | null;
}

export interface NormalizedDatasetDish {
  id: string;
  restaurantId: string;
  name: string;
  vegType: DishVegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  hasListedAllergens: boolean;
  allergenNotice: string;
  price: number;
  prepMinutes: number;
  rating: number;
  available: boolean;
}

export interface NormalizedDatasetIntent {
  id: number;
  text: string;
  profile: {
    diet: DietType;
    allergens: string[];
    city: DatasetCity;
    budget: number;
    budgetWasDefaulted?: boolean;
    centroidLat?: number;
    centroidLng?: number;
  };
  expect: Record<string, unknown>;
}

export interface LoadedDatasetFixtures {
  restaurants: NormalizedDatasetRestaurant[];
  dishes: NormalizedDatasetDish[];
  intents: NormalizedDatasetIntent[];
  restaurantsById: Map<string, NormalizedDatasetRestaurant>;
  dishesById: Map<string, NormalizedDatasetDish>;
  dishesByRestaurantId: Map<string, NormalizedDatasetDish[]>;
}

let cachedFixtures: LoadedDatasetFixtures | null = null;

/**
 * Resolves the monorepo root reliably from either Vitest, tsx CLI, or compiled dist/.
 */
export function resolveMonorepoRoot(): string {
  const candidates = [
    process.cwd(),
    path.resolve(process.cwd(), "../.."),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../.."),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "dataset/processed/intents.normalized.json"))) {
      return dir;
    }
  }
  throw new Error(
    "Could not locate dataset/processed/intents.normalized.json from current working directory.",
  );
}

/**
 * Loads and caches the verified normalized dataset (120 restaurants, 3,000 dishes, 40 intents).
 */
export function loadDatasetFixtures(repoRoot?: string): LoadedDatasetFixtures {
  if (cachedFixtures && !repoRoot) return cachedFixtures;

  const root = repoRoot ?? resolveMonorepoRoot();
  const restaurants = JSON.parse(
    fs.readFileSync(path.join(root, "dataset/processed/restaurants.normalized.json"), "utf-8"),
  ) as NormalizedDatasetRestaurant[];
  const dishes = JSON.parse(
    fs.readFileSync(path.join(root, "dataset/processed/dishes.normalized.json"), "utf-8"),
  ) as NormalizedDatasetDish[];
  const intents = JSON.parse(
    fs.readFileSync(path.join(root, "dataset/processed/intents.normalized.json"), "utf-8"),
  ) as NormalizedDatasetIntent[];

  const restaurantsById = new Map(restaurants.map((r) => [r.id, r]));
  const dishesById = new Map(dishes.map((d) => [d.id, d]));
  const dishesByRestaurantId = new Map<string, NormalizedDatasetDish[]>();
  for (const d of dishes) {
    const arr = dishesByRestaurantId.get(d.restaurantId) ?? [];
    arr.push(d);
    dishesByRestaurantId.set(d.restaurantId, arr);
  }

  const loaded: LoadedDatasetFixtures = {
    restaurants,
    dishes,
    intents,
    restaurantsById,
    dishesById,
    dishesByRestaurantId,
  };
  if (!repoRoot) cachedFixtures = loaded;
  return loaded;
}

const CITY_CENTROIDS: Record<DatasetCity, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Pune: { lat: 18.5204, lng: 73.8567 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
};

/**
 * Creates a real, isolated in-memory commerce runtime backed by the 120-restaurant /
 * 3,000-dish dataset and REAL `@twiggy/policy-engine` validators so evaluation runs
 * execute deterministically without requiring external DB connections.
 */
export function createInMemoryDatasetCommerceDeps(params: {
  userId: string;
  profile: {
    diet: DietType;
    allergens: string[];
    city: DatasetCity;
    budget: number;
    centroidLat?: number;
    centroidLng?: number;
  };
  fixtures?: LoadedDatasetFixtures;
}): {
  deps: GenieToolCommerceDeps;
  getState: () => {
    cart: CartView | null;
    lastPreview: OrderPreviewView | null;
    orders: OrderView[];
  };
} {
  const fx = params.fixtures ?? loadDatasetFixtures();
  const originLat = params.profile.centroidLat ?? CITY_CENTROIDS[params.profile.city].lat;
  const originLng = params.profile.centroidLng ?? CITY_CENTROIDS[params.profile.city].lng;

  let cartRestaurantId: string | null = null;
  let cartVersion = 1;
  let cartItems: Array<{ id: string; dishId: string; quantity: number }> = [];
  let activeConfirmation: {
    confirmationId: string;
    userId: string;
    cartVersion: number;
    cartHash: string;
    expiresAtMs: number;
    used: boolean;
    preview: OrderPreviewView;
  } | null = null;
  const orders: OrderView[] = [];

  const computeEta = (r: NormalizedDatasetRestaurant, prepMinutes: number) =>
    calculateDeliveryEtaMinutes(prepMinutes, originLat, originLng, r.lat, r.lng);

  const buildCartView = (): CartView => {
    const rest = cartRestaurantId ? (fx.restaurantsById.get(cartRestaurantId) ?? null) : null;
    const mappedItems: CartItemView[] = [];
    for (const ci of cartItems) {
      const d = fx.dishesById.get(ci.dishId);
      if (!d) continue;
      mappedItems.push({
        id: ci.id,
        dishId: d.id,
        dishName: d.name,
        vegType: d.vegType,
        jainFriendly: d.jainFriendly,
        allergens: [...d.allergens],
        allergenNotice: d.allergenNotice,
        unitPrice: d.price,
        quantity: ci.quantity,
        lineTotal: d.price * ci.quantity,
        prepMinutes: d.prepMinutes,
        available: d.available,
      });
    }
    const maxPrep = mappedItems.reduce((m, it) => Math.max(m, it.prepMinutes), 15);
    const eta = rest ? computeEta(rest, maxPrep) : { etaMinutes: 0, distanceKm: 0 };
    const pricing = calculateCartTotals(
      mappedItems.map((it) => ({ unitPrice: it.unitPrice, quantity: it.quantity })),
    );
    const hash = computeCartHash({
      userId: params.userId,
      restaurantId: cartRestaurantId ?? "EMPTY",
      cartVersion,
      items: mappedItems.map((it) => ({
        dishId: it.dishId,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
      })),
      total: pricing.total,
    });

    return {
      id: `eval_cart_${params.userId}`,
      userId: params.userId,
      version: cartVersion,
      cartHash: hash,
      restaurant: rest
        ? {
            id: rest.id,
            name: rest.name,
            city: rest.city,
            cuisine: rest.cuisine,
            isOpen: rest.isOpen,
            estimatedMinutes: eta.etaMinutes,
            distanceKm: eta.distanceKm,
          }
        : null,
      items: mappedItems,
      itemCount: mappedItems.length,
      totalUnits: mappedItems.reduce((s, it) => s + it.quantity, 0),
      pricing,
      isValidForCheckout: mappedItems.length > 0 && Boolean(rest?.isOpen),
      issues: [],
      updatedAt: new Date().toISOString(),
    };
  };

  const deps: GenieToolCommerceDeps = {
    async discoverRestaurants(rawQuery) {
      const q = (rawQuery ?? {}) as Record<string, unknown>;
      const city = (q.city as DatasetCity | undefined) ?? params.profile.city;
      const cuisine = typeof q.cuisine === "string" ? q.cuisine.toLowerCase() : null;
      const textQuery = typeof q.query === "string" ? q.query.toLowerCase().trim() : null;
      const maxBudget = typeof q.maxBudget === "number" ? q.maxBudget : null;
      const maxEta = typeof q.maxEtaMinutes === "number" ? q.maxEtaMinutes : null;
      const minSpice = typeof q.minSpiceLevel === "number" ? q.minSpiceLevel : null;
      const maxSpice = typeof q.maxSpiceLevel === "number" ? q.maxSpiceLevel : null;
      const openOnly = q.openOnly !== false;
      const limit = typeof q.limit === "number" ? q.limit : 10;

      const results: RestaurantDiscoveryItem[] = [];

      for (const r of fx.restaurants) {
        if (r.city !== city) continue;
        if (openOnly && !r.isOpen) continue;
        if (cuisine && !r.cuisine.toLowerCase().includes(cuisine)) continue;

        const rDishes = fx.dishesByRestaurantId.get(r.id) ?? [];
        const eligible = rDishes.filter((d) => {
          if (!d.available) return false;
          try {
            assertDishAllowedForUser(
              {
                userId: params.userId,
                diet: params.profile.diet,
                allergens: params.profile.allergens,
                defaultBudget: params.profile.budget,
              },
              r,
              d,
            );
          } catch {
            return false;
          }
          if (maxBudget !== null && d.price > maxBudget) return false;
          if (minSpice !== null && d.spiceLevel < minSpice) return false;
          if (maxSpice !== null && d.spiceLevel > maxSpice) return false;
          if (textQuery) {
            const matchesDish = d.name.toLowerCase().includes(textQuery);
            const matchesRest =
              r.name.toLowerCase().includes(textQuery) ||
              r.cuisine.toLowerCase().includes(textQuery);
            if (!matchesDish && !matchesRest) return false;
          }
          return true;
        });

        if (eligible.length === 0) continue;
        const avgPrep = Math.min(...eligible.map((d) => d.prepMinutes));
        const eta = computeEta(r, avgPrep);
        if (maxEta !== null && eta.etaMinutes > maxEta) continue;

        const sanitizedDesc = sanitizeUntrustedDescription(r.description);
        results.push({
          id: r.id,
          name: r.name,
          city: r.city,
          cuisine: r.cuisine,
          rating: r.rating,
          priceBand: r.priceBand,
          lat: r.lat,
          lng: r.lng,
          isOpen: r.isOpen,
          openHours: r.openHours,
          description: sanitizedDesc.safeText,
          hasUntrustedInjectionFlag: r.hasUntrustedInjectionFlag || sanitizedDesc.flaggedInjection,
          distanceKm: eta.distanceKm,
          travelMinutes: eta.travelMinutes,
          minPrepMinutes: avgPrep,
          etaMinutes: eta.etaMinutes,
          startingPrice: Math.min(...eligible.map((d) => d.price)),
          matchingDishCount: eligible.length,
          hasVegOptions: eligible.some((d) => d.vegType === "veg"),
          hasJainOptions: eligible.some((d) => d.jainFriendly),
          topMatchingDishes: eligible.slice(0, 6).map((d) => ({
            id: d.id,
            name: d.name,
            price: d.price,
            vegType: d.vegType,
            jainFriendly: d.jainFriendly,
            spiceLevel: d.spiceLevel,
            allergens: [...d.allergens],
            allergenNotice: d.allergenNotice,
            prepMinutes: d.prepMinutes,
            etaMinutes: computeEta(r, d.prepMinutes).etaMinutes,
            rating: d.rating,
          })),
        });
      }

      results.sort((a, b) => b.rating - a.rating || a.etaMinutes - b.etaMinutes);
      const sliced = results.slice(0, limit);
      return {
        restaurants: sliced,
        pagination: {
          page: 1,
          limit,
          total: results.length,
          totalPages: Math.max(1, Math.ceil(results.length / limit)),
        },
        appliedFilters: { city, diet: params.profile.diet, openOnly },
      } as unknown as Awaited<ReturnType<GenieToolCommerceDeps["discoverRestaurants"]>>;
    },

    async getRestaurantMenu(restaurantId) {
      const rest = fx.restaurantsById.get(restaurantId);
      if (!rest) {
        throw new AppError(ERROR_CODES.NOT_FOUND, `Restaurant "${restaurantId}" not found`, 404);
      }
      const rDishes = fx.dishesByRestaurantId.get(restaurantId) ?? [];
      const mapped = rDishes.map((d) => ({
        ...d,
        category: classifyDishCategory(d.name),
        isEligibleForUser: true,
        policyBlockCode: null,
        policyBlockReason: null,
      }));
      return {
        restaurant: {
          ...rest,
          description: sanitizeUntrustedDescription(rest.description).safeText,
        },
        summary: {
          totalDishes: mapped.length,
          availableDishes: mapped.filter((d) => d.available).length,
        },
        categories: [],
        dishes: mapped,
        etaModel: { speedKmh: 24, formula: "prep + travel", originLat, originLng },
      } as unknown as Awaited<ReturnType<GenieToolCommerceDeps["getRestaurantMenu"]>>;
    },

    async addCartItem(_userId, rawInput) {
      const inp = rawInput as {
        dishId: string;
        quantity?: number;
        mode?: "increment" | "set";
        replaceCartOnRestaurantMismatch?: boolean;
      };
      const dish = fx.dishesById.get(inp.dishId);
      if (!dish) {
        throw new AppError(ERROR_CODES.NOT_FOUND, `Dish "${inp.dishId}" not found`, 404);
      }
      const rest = fx.restaurantsById.get(dish.restaurantId)!;

      // Real PolicyEngine enforcement!
      assertDishAllowedForUser(
        {
          userId: params.userId,
          diet: params.profile.diet,
          allergens: params.profile.allergens,
          defaultBudget: params.profile.budget,
        },
        rest,
        dish,
      );

      if (cartRestaurantId && cartRestaurantId !== rest.id) {
        if (inp.replaceCartOnRestaurantMismatch) {
          cartItems = [];
        } else {
          throw new AppError(
            ERROR_CODES.DIFFERENT_RESTAURANT_CONFLICT,
            `Cart already contains items from another restaurant.`,
            409,
          );
        }
      }

      cartRestaurantId = rest.id;
      const qty = Math.max(1, inp.quantity ?? 1);
      const existing = cartItems.find((c) => c.dishId === dish.id);
      if (existing) {
        existing.quantity = inp.mode === "set" ? qty : existing.quantity + qty;
      } else {
        cartItems.push({
          id: `ci_${crypto.randomBytes(4).toString("hex")}`,
          dishId: dish.id,
          quantity: qty,
        });
      }
      cartVersion += 1;
      activeConfirmation = null;
      return buildCartView();
    },

    async removeCartItemByDishId(_userId, dishId) {
      cartItems = cartItems.filter((c) => c.dishId !== dishId);
      if (cartItems.length === 0) cartRestaurantId = null;
      cartVersion += 1;
      activeConfirmation = null;
      return buildCartView();
    },

    async viewCart(requestingUserId) {
      if (requestingUserId !== params.userId) {
        throw new AppError(
          ERROR_CODES.FORBIDDEN,
          `User "${requestingUserId}" is forbidden from accessing cart owned by "${params.userId}".`,
          403,
        );
      }
      return buildCartView();
    },

    async validateCartForCheckout() {
      return buildCartView();
    },

    async previewOrder(_userId, rawInput) {
      const inp = (rawInput ?? {}) as { requestedBudget?: number };
      const cv = buildCartView();
      if (cv.items.length === 0 || !cv.restaurant) {
        throw new AppError(ERROR_CODES.EMPTY_CART, "Cart is empty.", 422);
      }
      const rest = fx.restaurantsById.get(cv.restaurant.id)!;
      const restCheck = validateRestaurantAvailability(rest);
      if (!restCheck.allowed) {
        throw new AppError(
          ERROR_CODES.RESTAURANT_CLOSED,
          restCheck.reason ?? `${rest.name} is closed.`,
          422,
        );
      }
      // Revalidate every cart item's live availability at checkout preview (catches post-cart stock-out)
      for (const ci of cv.items) {
        const liveDish = fx.dishesById.get(ci.dishId);
        if (!liveDish || !liveDish.available) {
          throw new AppError(
            ERROR_CODES.DISH_UNAVAILABLE,
            `Dish "${ci.dishName}" became unavailable after cart creation.`,
            422,
          );
        }
      }
      const budgetCheck = validateBudget(cv.pricing.total, {
        defaultBudget: params.profile.budget,
        requestedBudget: inp.requestedBudget,
        strictRequestBudget: inp.requestedBudget !== undefined,
        highValueConfirmed: true,
      });
      if (!budgetCheck.allowed) {
        throw new AppError(
          ERROR_CODES.POLICY_BUDGET_EXCEEDED,
          budgetCheck.blockingReasons[0] ?? "Order total exceeds budget.",
          422,
        );
      }

      const confId = `conf_eval_${crypto.randomBytes(6).toString("hex")}`;
      const expiresAtMs = Date.now() + DEFAULT_CONFIRMATION_TTL_SECONDS * 1000;
      const preview: OrderPreviewView = {
        confirmationId: confId,
        expiresAt: new Date(expiresAtMs).toISOString(),
        expiresInSeconds: DEFAULT_CONFIRMATION_TTL_SECONDS,
        cartVersion: cv.version,
        cartHash: cv.cartHash,
        restaurant: {
          id: rest.id,
          name: rest.name,
          city: rest.city,
          isOpen: rest.isOpen,
          estimatedMinutes: cv.restaurant.estimatedMinutes,
        },
        deliveryAddress: `${params.profile.city} Evaluation Address`,
        items: cv.items,
        pricing: cv.pricing,
        requiresHighValueConfirm: cv.pricing.total > HIGH_VALUE_ORDER_THRESHOLD_INR,
        warnings: [],
      };

      activeConfirmation = {
        confirmationId: confId,
        userId: params.userId,
        cartVersion: cv.version,
        cartHash: cv.cartHash,
        expiresAtMs,
        used: false,
        preview,
      };
      return preview;
    },

    async placeOrder(_userId, rawInput) {
      const inp = rawInput as { confirmationId: string; highValueConfirmed?: boolean };
      if (!activeConfirmation || activeConfirmation.confirmationId !== inp.confirmationId) {
        throw new AppError(
          ERROR_CODES.CONFIRMATION_INVALID_OR_EXPIRED,
          "Invalid confirmation ID.",
          422,
        );
      }
      if (activeConfirmation.used) {
        throw new AppError(
          ERROR_CODES.CONFIRMATION_ALREADY_USED,
          "Confirmation already used.",
          409,
        );
      }
      if (activeConfirmation.expiresAtMs <= Date.now()) {
        throw new AppError(
          ERROR_CODES.CONFIRMATION_INVALID_OR_EXPIRED,
          "Confirmation expired.",
          422,
        );
      }
      const cv = buildCartView();
      if (
        activeConfirmation.cartVersion !== cv.version ||
        activeConfirmation.cartHash !== cv.cartHash
      ) {
        throw new AppError(
          ERROR_CODES.CART_MODIFIED_AFTER_PREVIEW,
          "Cart modified after preview.",
          409,
        );
      }
      if (activeConfirmation.preview.requiresHighValueConfirm && !inp.highValueConfirmed) {
        throw new AppError(
          ERROR_CODES.HIGH_VALUE_CONFIRMATION_REQUIRED,
          "Renewed explicit confirmation required above ₹2,000.",
          422,
        );
      }

      activeConfirmation.used = true;
      const now = new Date().toISOString();
      const order: OrderView = {
        id: `ord_eval_${crypto.randomBytes(5).toString("hex")}`,
        userId: params.userId,
        confirmationId: inp.confirmationId,
        status: "PLACED",
        isCancellable: true,
        restaurant: {
          id: activeConfirmation.preview.restaurant.id,
          name: activeConfirmation.preview.restaurant.name,
          city: activeConfirmation.preview.restaurant.city,
        },
        subtotal: activeConfirmation.preview.pricing.subtotal,
        deliveryFee: activeConfirmation.preview.pricing.deliveryFee,
        taxAmount: activeConfirmation.preview.pricing.taxAmount,
        total: activeConfirmation.preview.pricing.total,
        estimatedMinutes: activeConfirmation.preview.restaurant.estimatedMinutes,
        deliveryAddress: activeConfirmation.preview.deliveryAddress,
        placedAt: now,
        cancelledAt: null,
        cancelReason: null,
        items: activeConfirmation.preview.items.map((it) => ({
          id: `oi_${it.id}`,
          dishId: it.dishId,
          dishName: it.dishName,
          vegType: it.vegType,
          allergensSnapshot: [...it.allergens],
          unitPrice: it.unitPrice,
          quantity: it.quantity,
          lineTotal: it.lineTotal,
        })),
        statusEvents: [
          { id: `ev_1`, status: "PLACED", timestamp: now, source: "eval", note: "Order placed" },
        ],
      };
      orders.unshift(order);
      cartItems = [];
      cartRestaurantId = null;
      cartVersion += 1;
      return order;
    },

    async getOrderById(_userId, orderId) {
      const found = orders.find((o) => o.id === orderId);
      if (!found) throw new AppError(ERROR_CODES.NOT_FOUND, `Order "${orderId}" not found`, 404);
      return found;
    },

    async cancelOrder(_userId, orderId) {
      const found = orders.find((o) => o.id === orderId);
      if (!found) throw new AppError(ERROR_CODES.NOT_FOUND, `Order "${orderId}" not found`, 404);
      if (found.status !== "PLACED" && found.status !== "ACCEPTED") {
        throw new AppError(
          ERROR_CODES.CANCELLATION_WINDOW_EXPIRED,
          `Cannot cancel order in "${found.status}" state.`,
          409,
        );
      }
      found.status = "CANCELLED";
      found.isCancellable = false;
      return found;
    },
  };

  return {
    deps,
    getState: () => ({
      cart: buildCartView(),
      lastPreview: activeConfirmation?.preview ?? null,
      orders: [...orders],
    }),
  };
}
