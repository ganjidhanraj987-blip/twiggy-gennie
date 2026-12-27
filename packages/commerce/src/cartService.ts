import {
  AddCartItemRequestSchema,
  CART_MAX_DISTINCT_ITEMS,
  CART_MAX_ITEM_QUANTITY,
  CART_MAX_TOTAL_UNITS,
  CartValidateRequestSchema,
  DEFAULT_DELIVERY_FEE_INR,
  DEFAULT_TAX_RATE_PERCENT,
  ERROR_CODES,
  FREE_DELIVERY_THRESHOLD_INR,
  HIGH_VALUE_ORDER_THRESHOLD_INR,
  UpdateCartItemRequestSchema,
  type CartItemView,
  type CartPricingView,
  type CartValidationIssue,
  type CartView,
  type DatasetCity,
  type DishVegType,
} from "@twiggy/contracts";
import { prisma, withSerializableTransaction } from "@twiggy/database";
import {
  assertDishAllowedForUser,
  auditCartAllergenCompatibility,
  auditCartDietaryCompatibility,
  centralPolicyEngine,
  type PolicyDish,
  type PolicyRestaurant,
  type PolicyUserProfile,
} from "@twiggy/policy-engine";
import { AppError, computeCartHash } from "@twiggy/shared";
import {
  aggregatePreparationMinutes,
  estimateDeliveryForCoordinates,
  resolveCustomerDeliveryOrigin,
} from "./deliveryService";

export interface CartPricingConfig {
  baseDeliveryFeeInr: number;
  freeDeliveryThresholdInr: number;
  taxEnabled: boolean;
  taxRatePercent: number;
}

export function getCartPricingConfig(): CartPricingConfig {
  const rawTax = Number(process.env.TAX_RATE_PERCENT ?? DEFAULT_TAX_RATE_PERCENT);
  const taxEnabled = process.env.TAX_ENABLED !== "false";
  const taxRatePercent =
    taxEnabled && Number.isFinite(rawTax) && rawTax >= 0 && rawTax <= 30
      ? rawTax
      : taxEnabled
        ? DEFAULT_TAX_RATE_PERCENT
        : 0;

  return {
    baseDeliveryFeeInr: DEFAULT_DELIVERY_FEE_INR,
    freeDeliveryThresholdInr: FREE_DELIVERY_THRESHOLD_INR,
    taxEnabled,
    taxRatePercent,
  };
}

/**
 * Pure deterministic server-side pricing calculator shared across Cart, Order Preview,
 * Place Order, Genie Agent, and Remote MCP tools.
 */
export function calculateCartTotals(
  items: ReadonlyArray<{ unitPrice: number; quantity: number }>,
  config: CartPricingConfig = getCartPricingConfig(),
): CartPricingView {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  if (items.length === 0 || subtotal === 0) {
    return {
      currency: "INR",
      subtotal: 0,
      deliveryFee: 0,
      freeDeliveryApplied: false,
      freeDeliveryThreshold: config.freeDeliveryThresholdInr,
      taxRatePercent: config.taxEnabled ? config.taxRatePercent : 0,
      taxAmount: 0,
      total: 0,
      requiresHighValueConfirm: false,
    };
  }

  const freeDeliveryApplied =
    config.freeDeliveryThresholdInr > 0 && subtotal >= config.freeDeliveryThresholdInr;
  const deliveryFee = freeDeliveryApplied ? 0 : config.baseDeliveryFeeInr;
  const taxAmount = config.taxEnabled ? Math.round((subtotal * config.taxRatePercent) / 100) : 0;
  const total = subtotal + deliveryFee + taxAmount;

  return {
    currency: "INR",
    subtotal,
    deliveryFee,
    freeDeliveryApplied,
    freeDeliveryThreshold: config.freeDeliveryThresholdInr,
    taxRatePercent: config.taxEnabled ? config.taxRatePercent : 0,
    taxAmount,
    total,
    requiresHighValueConfirm: total > HIGH_VALUE_ORDER_THRESHOLD_INR,
  };
}

async function loadUserSafetyProfile(userId: string): Promise<{
  profile: PolicyUserProfile;
  city: DatasetCity;
  lat: number;
  lng: number;
}> {
  const userProfile = await prisma.userProfile.findUnique({ where: { userId } });
  const city = (userProfile?.city ?? "Bengaluru") as DatasetCity;
  const origin = resolveCustomerDeliveryOrigin({
    targetCity: city,
    userContext: userProfile ? { city, lat: userProfile.lat, lng: userProfile.lng } : undefined,
  });

  return {
    profile: {
      userId,
      diet: userProfile?.diet ?? "veg",
      allergens: userProfile?.allergens ?? [],
      defaultBudget: userProfile?.defaultBudget ?? 500,
    },
    city,
    lat: origin.lat,
    lng: origin.lng,
  };
}

/**
 * Pure hydration & validation helper for CartView (used by DB queries and unit tests).
 */
export function buildCartView(input: {
  id: string;
  userId: string;
  version: number;
  updatedAt: Date;
  profile: PolicyUserProfile;
  userLat: number;
  userLng: number;
  userCity: DatasetCity;
  restaurant:
    (PolicyRestaurant & { city: string; cuisine: string; lat: number; lng: number }) | null;
  items: ReadonlyArray<{
    id: string;
    quantity: number;
    dish: PolicyDish & {
      price: number;
      prepMinutes: number;
      allergenNotice?: string;
    };
  }>;
  requestedBudget?: number;
  budgetOverrideConfirmed?: boolean;
  strictRequestBudget?: boolean;
  strictDefaultBudget?: boolean;
  requestedAllergens?: readonly string[];
  failClosedOnUnverifiedEmptyAllergens?: boolean;
  pricingConfig?: CartPricingConfig;
}): CartView {
  const pricing = calculateCartTotals(
    input.items.map((i) => ({ unitPrice: i.dish.price, quantity: i.quantity })),
    input.pricingConfig,
  );

  const eta =
    input.restaurant && input.items.length > 0
      ? estimateDeliveryForCoordinates({
          preparationMinutes: aggregatePreparationMinutes(
            input.items.map((i) => i.dish.prepMinutes),
          ),
          restaurantLat: input.restaurant.lat,
          restaurantLng: input.restaurant.lng,
          origin: {
            lat: input.userLat,
            lng: input.userLng,
            city: input.userCity,
            source: "user_profile",
          },
        })
      : null;

  const cartHash =
    input.restaurant && input.items.length > 0
      ? computeCartHash({
          userId: input.userId,
          restaurantId: input.restaurant.id,
          cartVersion: input.version,
          items: input.items.map((i) => ({
            dishId: i.dish.id,
            quantity: i.quantity,
            unitPrice: i.dish.price,
          })),
          total: pricing.total,
        })
      : computeCartHash({
          userId: input.userId,
          restaurantId: "EMPTY",
          cartVersion: input.version,
          items: [],
          total: 0,
        });

  const decision = centralPolicyEngine.evaluateOrder({
    operation: "VALIDATE_CART",
    profile: input.profile,
    restaurant: input.restaurant,
    items: input.items.map((i) => ({
      dish: { ...i.dish, restaurantId: input.restaurant?.id },
      quantity: i.quantity,
    })),
    totalInr: pricing.total,
    requestedBudget: input.requestedBudget,
    budgetOverrideConfirmed: input.budgetOverrideConfirmed,
    strictRequestBudget:
      input.strictRequestBudget ??
      (input.requestedBudget !== undefined && !input.budgetOverrideConfirmed),
    strictDefaultBudget: input.strictDefaultBudget ?? false,
    requestedAllergens: input.requestedAllergens,
    failClosedOnUnverifiedEmptyAllergens: input.failClosedOnUnverifiedEmptyAllergens,
  });

  const issues: CartValidationIssue[] = [
    ...decision.violations.map((v) => ({
      code: v.code,
      severity: "BLOCKING" as const,
      message: v.reason,
      dishId: v.dishId,
    })),
    ...decision.warnings.map((w) => ({
      code: w.code,
      severity: "WARNING" as const,
      message: w.reason,
      dishId: w.dishId,
    })),
  ];

  const itemViews: CartItemView[] = input.items.map((i) => ({
    id: i.id,
    dishId: i.dish.id,
    dishName: i.dish.name,
    vegType: i.dish.vegType as DishVegType,
    jainFriendly: i.dish.jainFriendly,
    allergens: [...(i.dish.allergens ?? [])],
    allergenNotice: i.dish.allergenNotice ?? "No listed allergens in dataset",
    unitPrice: i.dish.price,
    quantity: i.quantity,
    lineTotal: i.dish.price * i.quantity,
    prepMinutes: i.dish.prepMinutes,
    available: i.dish.available,
  }));

  return {
    id: input.id,
    userId: input.userId,
    version: input.version,
    cartHash,
    restaurant: input.restaurant
      ? {
          id: input.restaurant.id,
          name: input.restaurant.name,
          city: input.restaurant.city,
          cuisine: input.restaurant.cuisine,
          isOpen: input.restaurant.isOpen,
          estimatedMinutes: eta?.etaMinutes ?? 0,
          distanceKm: eta?.distanceKm ?? 0,
        }
      : null,
    items: itemViews,
    itemCount: itemViews.length,
    totalUnits: itemViews.reduce((s, i) => s + i.quantity, 0),
    pricing,
    isValidForCheckout: decision.allowed,
    issues,
    updatedAt: input.updatedAt.toISOString(),
  };
}

async function fetchHydratedCart(
  userId: string,
  options?: {
    requestedBudget?: number;
    budgetOverrideConfirmed?: boolean;
    strictRequestBudget?: boolean;
    strictDefaultBudget?: boolean;
    requestedAllergens?: readonly string[];
    failClosedOnUnverifiedEmpty?: boolean;
    lat?: number;
    lng?: number;
  },
): Promise<CartView> {
  const userCtx = await loadUserSafetyProfile(userId);
  let cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      restaurant: true,
      items: {
        include: { dish: true },
        orderBy: { addedAt: "asc" },
      },
    },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId, version: 1 },
      include: {
        restaurant: true,
        items: { include: { dish: true }, orderBy: { addedAt: "asc" } },
      },
    });
  }

  return buildCartView({
    id: cart.id,
    userId: cart.userId,
    version: cart.version,
    updatedAt: cart.updatedAt,
    profile: userCtx.profile,
    userLat: options?.lat ?? userCtx.lat,
    userLng: options?.lng ?? userCtx.lng,
    userCity: userCtx.city,
    restaurant: cart.restaurant
      ? {
          id: cart.restaurant.id,
          name: cart.restaurant.name,
          city: cart.restaurant.city,
          cuisine: cart.restaurant.cuisine,
          isOpen: cart.restaurant.isOpen,
          lat: cart.restaurant.lat,
          lng: cart.restaurant.lng,
        }
      : null,
    items: cart.items.map((it) => ({
      id: it.id,
      quantity: it.quantity,
      dish: {
        id: it.dish.id,
        restaurantId: it.dish.restaurantId,
        name: it.dish.name,
        vegType: it.dish.vegType,
        jainFriendly: it.dish.jainFriendly,
        allergens: it.dish.allergens,
        allergenNotice: it.dish.allergenNotice,
        available: it.dish.available,
        price: it.dish.price,
        prepMinutes: it.dish.prepMinutes,
      },
    })),
    requestedBudget: options?.requestedBudget,
    budgetOverrideConfirmed: options?.budgetOverrideConfirmed,
    strictRequestBudget: options?.strictRequestBudget,
    strictDefaultBudget: options?.strictDefaultBudget,
    requestedAllergens: options?.requestedAllergens,
    failClosedOnUnverifiedEmptyAllergens: options?.failClosedOnUnverifiedEmpty,
  });
}

export async function viewCart(userId: string): Promise<CartView> {
  return fetchHydratedCart(userId);
}

export async function validateCartForCheckout(
  userId: string,
  rawInput?: unknown,
): Promise<CartView> {
  const parsed = CartValidateRequestSchema.parse(rawInput ?? {});
  return fetchHydratedCart(userId, parsed);
}

/**
 * Adds or updates a dish in the authenticated user's cart inside a Serializable transaction.
 * Enforces PolicyEngine guardrails, single-restaurant consistency, limits & confirmation invalidation.
 */
export async function addCartItem(
  userId: string,
  rawInput: unknown,
  correlationId?: string,
): Promise<CartView> {
  const input = AddCartItemRequestSchema.parse(rawInput);
  const userCtx = await loadUserSafetyProfile(userId);

  const dish = await prisma.dish.findUnique({
    where: { id: input.dishId },
    include: { restaurant: true },
  });
  if (!dish) {
    throw new AppError(ERROR_CODES.NOT_FOUND, `Dish "${input.dishId}" was not found`, 404);
  }

  // Backend PolicyEngine enforcement before mutating DB state
  assertDishAllowedForUser(
    userCtx.profile,
    { id: dish.restaurant.id, name: dish.restaurant.name, isOpen: dish.restaurant.isOpen },
    {
      id: dish.id,
      restaurantId: dish.restaurantId,
      name: dish.name,
      vegType: dish.vegType,
      jainFriendly: dish.jainFriendly,
      allergens: dish.allergens,
      available: dish.available,
      price: dish.price,
    },
    { quantity: input.quantity, correlationId },
  );

  await withSerializableTransaction(async (tx) => {
    let cart = await tx.cart.findUnique({
      where: { userId },
      include: { items: true },
    });
    if (!cart) {
      cart = await tx.cart.create({ data: { userId, version: 1 }, include: { items: true } });
    }

    if (cart.restaurantId && cart.restaurantId !== dish.restaurantId && cart.items.length > 0) {
      if (!input.replaceCartOnRestaurantMismatch) {
        throw new AppError(
          ERROR_CODES.DIFFERENT_RESTAURANT_CONFLICT,
          "Cart already contains items from another restaurant. Clear cart or pass replaceCartOnRestaurantMismatch=true.",
          409,
          { currentRestaurantId: cart.restaurantId, requestedRestaurantId: dish.restaurantId },
        );
      }
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      cart.items = [];
    }

    const existing = cart.items.find((i) => i.dishId === dish.id);
    const nextQty =
      input.mode === "set" ? input.quantity : (existing?.quantity ?? 0) + input.quantity;

    if (nextQty > CART_MAX_ITEM_QUANTITY) {
      throw new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        `Maximum quantity per dish is ${CART_MAX_ITEM_QUANTITY}`,
        400,
      );
    }

    const nextDistinct = existing ? cart.items.length : cart.items.length + 1;
    if (nextDistinct > CART_MAX_DISTINCT_ITEMS) {
      throw new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        `Maximum ${CART_MAX_DISTINCT_ITEMS} distinct dishes allowed per cart`,
        400,
      );
    }

    const otherUnits = cart.items
      .filter((i) => i.dishId !== dish.id)
      .reduce((s, i) => s + i.quantity, 0);
    if (otherUnits + nextQty > CART_MAX_TOTAL_UNITS) {
      throw new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        `Cart cannot exceed ${CART_MAX_TOTAL_UNITS} total units`,
        400,
      );
    }

    await tx.cartItem.upsert({
      where: { cartId_dishId: { cartId: cart.id, dishId: dish.id } },
      create: { cartId: cart.id, dishId: dish.id, quantity: nextQty },
      update: { quantity: nextQty },
    });

    await tx.cart.update({
      where: { id: cart.id },
      data: { restaurantId: dish.restaurantId, version: { increment: 1 } },
    });

    // Material cart edit invalidates any unconsumed checkout confirmations
    await tx.orderConfirmation.updateMany({
      where: { userId, consumedAt: null, invalidatedAt: null },
      data: { invalidatedAt: new Date() },
    });
  });

  return fetchHydratedCart(userId);
}

export async function updateCartItemQuantity(
  userId: string,
  cartItemId: string,
  rawInput: unknown,
): Promise<CartView> {
  const input = UpdateCartItemRequestSchema.parse(rawInput);
  if (input.quantity === 0) {
    return removeCartItem(userId, cartItemId, input.expectedVersion);
  }

  const userCtx = await loadUserSafetyProfile(userId);

  await withSerializableTransaction(async (tx) => {
    const item = await tx.cartItem.findUnique({
      where: { id: cartItemId },
      include: { cart: { include: { items: true } }, dish: { include: { restaurant: true } } },
    });
    if (!item) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "Cart item not found", 404);
    }
    if (item.cart.userId !== userId) {
      throw new AppError(ERROR_CODES.FORBIDDEN, "Cannot modify another user's cart item", 403);
    }
    if (input.expectedVersion !== undefined && item.cart.version !== input.expectedVersion) {
      throw new AppError(
        ERROR_CODES.CART_VERSION_CONFLICT,
        "Cart was modified concurrently. Refresh and retry.",
        409,
      );
    }

    // Step 6.2 — Re-enforce PolicyEngine (diet, allergen, availability) on quantity mutation
    assertDishAllowedForUser(
      userCtx.profile,
      {
        id: item.dish.restaurant.id,
        name: item.dish.restaurant.name,
        isOpen: item.dish.restaurant.isOpen,
      },
      {
        id: item.dish.id,
        restaurantId: item.dish.restaurantId,
        name: item.dish.name,
        vegType: item.dish.vegType,
        jainFriendly: item.dish.jainFriendly,
        allergens: item.dish.allergens,
        available: item.dish.available,
        price: item.dish.price,
      },
      { quantity: input.quantity },
    );

    const otherUnits = item.cart.items
      .filter((i) => i.id !== cartItemId)
      .reduce((s, i) => s + i.quantity, 0);
    if (otherUnits + input.quantity > CART_MAX_TOTAL_UNITS) {
      throw new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        `Cart cannot exceed ${CART_MAX_TOTAL_UNITS} total units`,
        400,
      );
    }

    await tx.cartItem.update({
      where: { id: cartItemId },
      data: { quantity: input.quantity },
    });
    await tx.cart.update({
      where: { id: item.cartId },
      data: { version: { increment: 1 } },
    });
    await tx.orderConfirmation.updateMany({
      where: { userId, consumedAt: null, invalidatedAt: null },
      data: { invalidatedAt: new Date() },
    });
  });

  return fetchHydratedCart(userId);
}

export async function removeCartItem(
  userId: string,
  cartItemId: string,
  expectedVersion?: number,
): Promise<CartView> {
  await withSerializableTransaction(async (tx) => {
    const item = await tx.cartItem.findUnique({
      where: { id: cartItemId },
      include: { cart: { include: { items: true } } },
    });
    if (!item) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "Cart item not found", 404);
    }
    if (item.cart.userId !== userId) {
      throw new AppError(ERROR_CODES.FORBIDDEN, "Cannot remove another user's cart item", 403);
    }
    if (expectedVersion !== undefined && item.cart.version !== expectedVersion) {
      throw new AppError(ERROR_CODES.CART_VERSION_CONFLICT, "Cart version conflict", 409);
    }

    await tx.cartItem.delete({ where: { id: cartItemId } });
    const remaining = item.cart.items.length - 1;
    await tx.cart.update({
      where: { id: item.cartId },
      data: {
        restaurantId: remaining <= 0 ? null : item.cart.restaurantId,
        version: { increment: 1 },
      },
    });
    await tx.orderConfirmation.updateMany({
      where: { userId, consumedAt: null, invalidatedAt: null },
      data: { invalidatedAt: new Date() },
    });
  });

  return fetchHydratedCart(userId);
}

/**
 * Step 7.2 — Removes a dish from the authenticated user's cart by `dishId` inside a
 * Serializable transaction (used by MCP `add_to_cart({ dishId, quantity: 0 })` for
 * multi-turn conversational removals like "remove the starter").
 * Uses existing `@@unique([cartId, dishId])` index for O(1) lookup and invalidates
 * any pending OrderConfirmation records.
 */
export async function removeCartItemByDishId(userId: string, dishId: string): Promise<CartView> {
  await withSerializableTransaction(async (tx) => {
    const cart = await tx.cart.findUnique({
      where: { userId },
      include: { items: true },
    });
    if (!cart) {
      throw new AppError(ERROR_CODES.NOT_FOUND, `Dish "${dishId}" is not in your cart`, 404);
    }

    const existing = cart.items.find((i) => i.dishId === dishId);
    if (!existing) {
      throw new AppError(ERROR_CODES.NOT_FOUND, `Dish "${dishId}" is not in your cart`, 404);
    }

    await tx.cartItem.delete({
      where: { cartId_dishId: { cartId: cart.id, dishId } },
    });

    const remaining = cart.items.length - 1;
    await tx.cart.update({
      where: { id: cart.id },
      data: {
        restaurantId: remaining <= 0 ? null : cart.restaurantId,
        version: { increment: 1 },
      },
    });

    await tx.orderConfirmation.updateMany({
      where: { userId, consumedAt: null, invalidatedAt: null },
      data: { invalidatedAt: new Date() },
    });
  });

  return fetchHydratedCart(userId);
}

export async function clearCart(userId: string): Promise<CartView> {
  await withSerializableTransaction(async (tx) => {
    const cart = await tx.cart.findUnique({ where: { userId } });
    if (!cart) return;
    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    await tx.cart.update({
      where: { id: cart.id },
      data: { restaurantId: null, version: { increment: 1 } },
    });
    await tx.orderConfirmation.updateMany({
      where: { userId, consumedAt: null, invalidatedAt: null },
      data: { invalidatedAt: new Date() },
    });
  });
  return fetchHydratedCart(userId);
}

/**
 * Step 6.2 — Removes cart items incompatible with the authenticated user's current
 * saved dietary profile (e.g. after tightening profile nonveg -> veg or veg -> jain),
 * increments cart.version, and invalidates any unconsumed checkout confirmations.
 */
export async function pruneIncompatibleCartItems(userId: string): Promise<{
  removedDishIds: string[];
  removedCount: number;
  removedByReason: { dietary: string[]; allergen: string[] };
  cart: CartView;
}> {
  const userCtx = await loadUserSafetyProfile(userId);
  let removedDishIds: string[] = [];
  const dietaryRemoved: string[] = [];
  const allergenRemoved: string[] = [];

  await withSerializableTransaction(async (tx) => {
    const cart = await tx.cart.findUnique({
      where: { userId },
      include: { items: { include: { dish: true } } },
    });
    if (!cart || cart.items.length === 0) return;

    const mapped = cart.items.map((it) => ({
      itemId: it.id,
      dish: {
        id: it.dish.id,
        name: it.dish.name,
        vegType: it.dish.vegType,
        jainFriendly: it.dish.jainFriendly,
        allergens: it.dish.allergens,
      },
    }));

    const dietAudit = auditCartDietaryCompatibility(userCtx.profile.diet, mapped);
    const allergenAudit = auditCartAllergenCompatibility(userCtx.profile.allergens, mapped);

    const itemIdsSet = new Set<string>();
    const dishIdsSet = new Set<string>();

    for (const x of dietAudit.incompatibleItems) {
      if (x.itemId) itemIdsSet.add(x.itemId);
      dishIdsSet.add(x.dishId);
      dietaryRemoved.push(x.dishId);
    }
    for (const x of allergenAudit.conflictingItems) {
      if (x.itemId) itemIdsSet.add(x.itemId);
      dishIdsSet.add(x.dishId);
      allergenRemoved.push(x.dishId);
    }

    if (itemIdsSet.size === 0) return;

    const itemIdsToDelete = [...itemIdsSet];
    removedDishIds = [...dishIdsSet];

    await tx.cartItem.deleteMany({ where: { id: { in: itemIdsToDelete } } });
    const remaining = cart.items.length - itemIdsToDelete.length;
    await tx.cart.update({
      where: { id: cart.id },
      data: {
        restaurantId: remaining <= 0 ? null : cart.restaurantId,
        version: { increment: 1 },
      },
    });
    await tx.orderConfirmation.updateMany({
      where: { userId, consumedAt: null, invalidatedAt: null },
      data: { invalidatedAt: new Date() },
    });
  });

  const cart = await fetchHydratedCart(userId);
  return {
    removedDishIds,
    removedCount: removedDishIds.length,
    removedByReason: {
      dietary: [...new Set(dietaryRemoved)],
      allergen: [...new Set(allergenRemoved)],
    },
    cart,
  };
}
