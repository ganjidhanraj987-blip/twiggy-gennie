import {
  CancelOrderRequestSchema,
  CreateOrderRequestSchema,
  DEFAULT_CONFIRMATION_TTL_SECONDS,
  ERROR_CODES,
  OrderListQuerySchema,
  ORDER_STAGE_METADATA,
  PreviewOrderRequestSchema,
  SimulateAdvanceOrderRequestSchema,
  UpdateOrderStatusRequestSchema,
  type OrderLifecycleResponse,
  type OrderPreviewView,
  type OrderStatus,
  type OrderView,
} from "@twiggy/contracts";
import {
  buildPaginationMeta,
  isUniqueConstraintError,
  normalizePagination,
  prisma,
  withSerializableTransaction,
} from "@twiggy/database";
import { assertOrderAllowedForUser } from "@twiggy/policy-engine";
import { AppError, computeCartHash } from "@twiggy/shared";
import { calculateCartTotals, validateCartForCheckout } from "./cartService";
import { liveOrderEventBus } from "./liveOrderEventBus";
import { verifyConfirmationRecord } from "./confirmationService";
import {
  computeMissingLifecycleEvents,
  computeOrderLifecycleProjection,
  resolveNextSimulatedStep,
  resolveOrderSimulatorConfig,
} from "./orderLifecycleSimulator";
export { verifyConfirmationRecord } from "./confirmationService";
import {
  assertValidOrderTransition,
  deriveSimulatedOrderStatus,
  isOrderCancellable,
} from "./orderStateMachine";

function mapOrderRecordToView(order: {
  id: string;
  userId: string;
  confirmationId: string;
  status: OrderStatus;
  subtotal: number;
  deliveryFee: number;
  taxAmount: number;
  total: number;
  estimatedMinutes: number;
  deliveryAddress: string;
  placedAt: Date;
  cancelledAt: Date | null;
  cancelReason: string | null;
  restaurant: { id: string; name: string; city: string };
  items: Array<{
    id: string;
    dishId: string;
    dishName: string;
    vegType: "veg" | "egg" | "nonveg";
    allergensSnapshot: string[];
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  statusEvents: Array<{
    id: string;
    status: OrderStatus;
    timestamp: Date;
    source: string;
    note: string | null;
  }>;
}): OrderView {
  return {
    id: order.id,
    userId: order.userId,
    confirmationId: order.confirmationId,
    status: order.status,
    isCancellable: isOrderCancellable(order.status),
    restaurant: {
      id: order.restaurant.id,
      name: order.restaurant.name,
      city: order.restaurant.city,
    },
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    taxAmount: order.taxAmount,
    total: order.total,
    estimatedMinutes: order.estimatedMinutes,
    deliveryAddress: order.deliveryAddress,
    placedAt: order.placedAt.toISOString(),
    cancelledAt: order.cancelledAt ? order.cancelledAt.toISOString() : null,
    cancelReason: order.cancelReason,
    items: order.items.map((it) => ({
      id: it.id,
      dishId: it.dishId,
      dishName: it.dishName,
      vegType: it.vegType,
      allergensSnapshot: it.allergensSnapshot,
      unitPrice: it.unitPrice,
      quantity: it.quantity,
      lineTotal: it.lineTotal,
    })),
    statusEvents: order.statusEvents.map((ev) => ({
      id: ev.id,
      status: ev.status,
      timestamp: ev.timestamp.toISOString(),
      source: ev.source,
      note: ev.note,
    })),
  };
}

/**
 * Step 5.5 — Revalidates live cart via PolicyEngine and issues a backend-owned,
 * expiring, single-use OrderConfirmation bound to cartVersion + SHA-256 cartHash.
 */
export async function previewOrder(
  userId: string,
  rawInput?: unknown,
  correlationId?: string,
): Promise<OrderPreviewView> {
  const input = PreviewOrderRequestSchema.parse(rawInput ?? {});
  const cart = await validateCartForCheckout(userId, {
    requestedBudget: input.requestedBudget,
    budgetOverrideConfirmed: input.budgetOverrideConfirmed,
    strictRequestBudget: input.requestedBudget !== undefined && !input.budgetOverrideConfirmed,
    strictDefaultBudget: input.strictDefaultBudget,
    requestedAllergens: input.requestedAllergens,
    failClosedOnUnverifiedEmpty: input.failClosedOnUnverifiedEmpty,
  });

  if (!cart.isValidForCheckout || !cart.restaurant || cart.items.length === 0) {
    const firstBlocking = cart.issues.find((i) => i.severity === "BLOCKING");
    const explicitCode =
      (firstBlocking?.code as (typeof ERROR_CODES)[keyof typeof ERROR_CODES] | undefined) ??
      ERROR_CODES.VALIDATION_ERROR;
    const statusCode =
      explicitCode === ERROR_CODES.RESTAURANT_CLOSED ||
      explicitCode === ERROR_CODES.DISH_UNAVAILABLE ||
      explicitCode === ERROR_CODES.DIFFERENT_RESTAURANT_CONFLICT
        ? 409
        : 422;
    throw new AppError(
      explicitCode,
      firstBlocking?.message ?? "Cart cannot be previewed in its current state.",
      statusCode,
      { issues: cart.issues, correlationId },
    );
  }

  const profile = await prisma.userProfile.findUnique({ where: { userId } });
  const addressRow = input.addressId
    ? await prisma.userAddress.findFirst({ where: { id: input.addressId, userId } })
    : await prisma.userAddress.findFirst({ where: { userId, isDefault: true } });

  const deliveryAddress = addressRow
    ? `${addressRow.line1}, ${addressRow.city}`
    : `${profile?.address ?? "City Centre"}, ${profile?.city ?? cart.restaurant.city}`;

  const now = new Date();
  const expiresAt = new Date(now.getTime() + DEFAULT_CONFIRMATION_TTL_SECONDS * 1000);

  const confirmation = await withSerializableTransaction(async (tx) => {
    await tx.orderConfirmation.updateMany({
      where: { userId, consumedAt: null, invalidatedAt: null },
      data: { invalidatedAt: now },
    });

    return tx.orderConfirmation.create({
      data: {
        userId,
        restaurantId: cart.restaurant!.id,
        cartVersion: cart.version,
        cartHash: cart.cartHash,
        subtotal: cart.pricing.subtotal,
        deliveryFee: cart.pricing.deliveryFee,
        taxAmount: cart.pricing.taxAmount,
        total: cart.pricing.total,
        requiresHighValueConfirm: cart.pricing.requiresHighValueConfirm,
        expiresAt,
      },
    });
  });

  return {
    confirmationId: confirmation.id,
    expiresAt: confirmation.expiresAt.toISOString(),
    expiresInSeconds: DEFAULT_CONFIRMATION_TTL_SECONDS,
    cartVersion: cart.version,
    cartHash: cart.cartHash,
    restaurant: {
      id: cart.restaurant.id,
      name: cart.restaurant.name,
      city: cart.restaurant.city,
      isOpen: cart.restaurant.isOpen,
      estimatedMinutes: cart.restaurant.estimatedMinutes,
    },
    deliveryAddress,
    items: cart.items,
    pricing: cart.pricing,
    requiresHighValueConfirm: confirmation.requiresHighValueConfirm,
    warnings: cart.issues.filter((i) => i.severity === "WARNING").map((w) => w.message),
  };
}

/**
 * Step 5.5 — Atomically validates confirmation, re-runs PolicyEngine, snapshots
 * OrderItems (immutable prices & allergens), records initial PLACED event, and clears cart.
 */
export async function placeOrder(
  userId: string,
  rawInput: unknown,
  correlationId?: string,
): Promise<OrderView> {
  const input = CreateOrderRequestSchema.parse(rawInput);
  const liveCart = await validateCartForCheckout(userId);
  const userProfile = await prisma.userProfile.findUnique({ where: { userId } });

  if (!liveCart.restaurant || liveCart.items.length === 0) {
    throw new AppError(ERROR_CODES.EMPTY_CART, "Cannot place an order with an empty cart.", 422);
  }

  // Re-verify full PolicyEngine constraints for PLACE_ORDER operation
  assertOrderAllowedForUser({
    operation: "PLACE_ORDER",
    profile: {
      userId,
      diet: userProfile?.diet ?? "veg",
      allergens: userProfile?.allergens ?? [],
      defaultBudget: userProfile?.defaultBudget ?? 500,
    },
    restaurant: {
      id: liveCart.restaurant.id,
      name: liveCart.restaurant.name,
      isOpen: liveCart.restaurant.isOpen,
    },
    items: liveCart.items.map((it) => ({
      quantity: it.quantity,
      dish: {
        id: it.dishId,
        restaurantId: liveCart.restaurant!.id,
        name: it.dishName,
        vegType: it.vegType,
        jainFriendly: it.jainFriendly,
        allergens: it.allergens,
        available: it.available,
        price: it.unitPrice,
      },
    })),
    totalInr: liveCart.pricing.total,
    requestedBudget: input.requestedBudget,
    budgetOverrideConfirmed: input.budgetOverrideConfirmed,
    strictRequestBudget: input.requestedBudget !== undefined && !input.budgetOverrideConfirmed,
    highValueConfirmed: input.highValueConfirmed,
    correlationId,
  });

  const addressRow = input.addressId
    ? await prisma.userAddress.findFirst({ where: { id: input.addressId, userId } })
    : await prisma.userAddress.findFirst({ where: { userId, isDefault: true } });

  const deliveryAddress = addressRow
    ? `${addressRow.line1}, ${addressRow.city}`
    : `${userProfile?.address ?? "City Centre"}, ${userProfile?.city ?? liveCart.restaurant.city}`;

  try {
    const created = await withSerializableTransaction(async (tx) => {
      // Step 6.3 — Atomic live-DB checkout revalidation of restaurant, dishes, diet & allergens
      const liveTxCart = await tx.cart.findUnique({
        where: { userId },
        include: { restaurant: true, items: { include: { dish: true } } },
      });
      const liveTxProfile = await tx.userProfile.findUnique({ where: { userId } });
      if (!liveTxCart || !liveTxCart.restaurant || liveTxCart.items.length === 0) {
        throw new AppError(
          ERROR_CODES.EMPTY_CART,
          "Cannot place an order with an empty cart.",
          422,
        );
      }
      // Step 6.6 — Recompute pricing & SHA-256 cartHash from LIVE transactional DB rows
      // so any concurrent cart mutation or menu price change immediately fails closed.
      const liveTxPricing = calculateCartTotals(
        liveTxCart.items.map((it) => ({ unitPrice: it.dish.price, quantity: it.quantity })),
      );
      const liveTxCartHash = computeCartHash({
        userId,
        restaurantId: liveTxCart.restaurant.id,
        cartVersion: liveTxCart.version,
        items: liveTxCart.items.map((it) => ({
          dishId: it.dish.id,
          quantity: it.quantity,
          unitPrice: it.dish.price,
        })),
        total: liveTxPricing.total,
      });

      assertOrderAllowedForUser({
        operation: "PLACE_ORDER",
        profile: {
          userId,
          diet: liveTxProfile?.diet ?? "veg",
          allergens: liveTxProfile?.allergens ?? [],
          defaultBudget: liveTxProfile?.defaultBudget ?? 500,
        },
        restaurant: {
          id: liveTxCart.restaurant.id,
          name: liveTxCart.restaurant.name,
          isOpen: liveTxCart.restaurant.isOpen,
        },
        items: liveTxCart.items.map((it) => ({
          quantity: it.quantity,
          dish: {
            id: it.dish.id,
            restaurantId: liveTxCart.restaurant!.id,
            name: it.dish.name,
            vegType: it.dish.vegType,
            jainFriendly: it.dish.jainFriendly,
            allergens: it.dish.allergens,
            available: it.dish.available,
            price: it.dish.price,
          },
        })),
        totalInr: liveTxPricing.total,
        requestedBudget: input.requestedBudget,
        budgetOverrideConfirmed: input.budgetOverrideConfirmed,
        strictRequestBudget: input.requestedBudget !== undefined && !input.budgetOverrideConfirmed,
        highValueConfirmed: input.highValueConfirmed,
        correlationId,
      });

      const confirmation = await tx.orderConfirmation.findUnique({
        where: { id: input.confirmationId },
      });
      if (!confirmation) {
        throw new AppError(
          ERROR_CODES.CONFIRMATION_INVALID_OR_EXPIRED,
          "Order confirmation ID was not found.",
          404,
        );
      }

      const now = new Date();
      verifyConfirmationRecord({
        confirmation,
        authenticatedUserId: userId,
        liveRestaurantId: liveTxCart.restaurant.id,
        liveCartVersion: liveTxCart.version,
        liveCartHash: liveTxCartHash,
        liveSubtotal: liveTxPricing.subtotal,
        liveDeliveryFee: liveTxPricing.deliveryFee,
        liveTaxAmount: liveTxPricing.taxAmount,
        liveTotal: liveTxPricing.total,
        highValueConfirmed: input.highValueConfirmed,
        now,
      });

      const consumed = await tx.orderConfirmation.updateMany({
        where: {
          id: confirmation.id,
          userId,
          consumedAt: null,
          invalidatedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          consumedAt: now,
          ...(confirmation.requiresHighValueConfirm && input.highValueConfirmed
            ? { highValueConfirmedAt: now }
            : {}),
        },
      });

      if (consumed.count !== 1) {
        throw new AppError(
          ERROR_CODES.CONFIRMATION_ALREADY_USED,
          "Confirmation token was already consumed or expired.",
          409,
        );
      }

      const order = await tx.order.create({
        data: {
          userId,
          restaurantId: liveCart.restaurant!.id,
          addressId: addressRow?.id ?? null,
          confirmationId: confirmation.id,
          status: "PLACED",
          subtotal: liveTxPricing.subtotal,
          deliveryFee: liveTxPricing.deliveryFee,
          taxAmount: liveTxPricing.taxAmount,
          total: liveTxPricing.total,
          estimatedMinutes: liveCart.restaurant!.estimatedMinutes,
          deliveryAddress,
          deliveryLat: addressRow?.lat ?? userProfile?.lat ?? null,
          deliveryLng: addressRow?.lng ?? userProfile?.lng ?? null,
          items: {
            create: liveTxCart.items.map((it) => ({
              dishId: it.dish.id,
              dishName: it.dish.name,
              vegType: it.dish.vegType,
              allergensSnapshot: it.dish.allergens,
              unitPrice: it.dish.price,
              quantity: it.quantity,
              lineTotal: it.dish.price * it.quantity,
            })),
          },
          statusEvents: {
            create: {
              status: "PLACED",
              source: "checkout",
              note: "Order placed and accepted by Twiggy.",
            },
          },
        },
        include: {
          restaurant: { select: { id: true, name: true, city: true } },
          items: true,
          statusEvents: { orderBy: { timestamp: "asc" } },
        },
      });

      // Reset cart cleanly post-order
      await tx.cartItem.deleteMany({ where: { cartId: liveCart.id } });
      await tx.cart.update({
        where: { id: liveCart.id },
        data: { restaurantId: null, version: { increment: 1 } },
      });

      return order;
    });

    const placedView = mapOrderRecordToView(created);
    liveOrderEventBus.publishOrderUpdate({
      order: placedView,
      previousStatus: null,
      source: "checkout",
    });
    return placedView;
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new AppError(
        ERROR_CODES.CONFIRMATION_ALREADY_USED,
        "An order has already been placed with this confirmation ID.",
        409,
      );
    }
    throw err;
  }
}

const ORDER_INCLUDE = {
  restaurant: { select: { id: true, name: true, city: true } },
  items: true,
  statusEvents: { orderBy: { timestamp: "asc" as const } },
} as const;

/**
 * Step 6.7 — Atomically persists ALL missing intermediate simulated lifecycle transitions
 * inside a Serializable transaction so event history is complete, monotonic, and idempotent.
 */
async function syncOrderLifecycleInDb(
  orderId: string,
  now: Date = new Date(),
): Promise<{ order: OrderView; catchUpEventsPersisted: number }> {
  const config = resolveOrderSimulatorConfig();
  let catchUpEventsPersisted = 0;

  const synced = await withSerializableTransaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE,
    });
    if (!order) {
      throw new AppError(ERROR_CODES.NOT_FOUND, `Order "${orderId}" was not found`, 404);
    }

    const plan = computeMissingLifecycleEvents({
      placedAt: order.placedAt,
      currentStatus: order.status,
      existingEventStatuses: order.statusEvents.map((e) => e.status),
      now,
      config,
    });

    if (plan.targetStatus === order.status && plan.missingEvents.length === 0) {
      return order;
    }

    catchUpEventsPersisted = plan.missingEvents.length;

    return tx.order.update({
      where: { id: order.id },
      data: {
        status: plan.targetStatus,
        ...(plan.missingEvents.length > 0
          ? {
              statusEvents: {
                create: plan.missingEvents.map((ev) => ({
                  status: ev.status,
                  timestamp: ev.timestamp,
                  source: ev.source,
                  note: ev.note,
                })),
              },
            }
          : {}),
      },
      include: ORDER_INCLUDE,
    });
  });

  const syncedView = mapOrderRecordToView(synced);
  if (catchUpEventsPersisted > 0) {
    liveOrderEventBus.publishOrderUpdate({
      order: syncedView,
      source: "simulator",
    });
  }
  return {
    order: syncedView,
    catchUpEventsPersisted,
  };
}

export async function getOrderById(userId: string, orderId: string): Promise<OrderView> {
  const existing = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, userId: true },
  });

  if (!existing) {
    throw new AppError(ERROR_CODES.NOT_FOUND, `Order "${orderId}" was not found`, 404);
  }
  if (existing.userId !== userId) {
    throw new AppError(
      ERROR_CODES.FORBIDDEN,
      "You do not have permission to track this order",
      403,
    );
  }

  const { order } = await syncOrderLifecycleInDb(orderId);
  return order;
}

export async function getOrderLifecycle(
  userId: string,
  orderId: string,
): Promise<OrderLifecycleResponse> {
  const existing = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, userId: true },
  });
  if (!existing) {
    throw new AppError(ERROR_CODES.NOT_FOUND, `Order "${orderId}" was not found`, 404);
  }
  if (existing.userId !== userId) {
    throw new AppError(
      ERROR_CODES.FORBIDDEN,
      "You do not have permission to track this order",
      403,
    );
  }

  const now = new Date();
  const simulatorConfig = resolveOrderSimulatorConfig();
  const { order, catchUpEventsPersisted } = await syncOrderLifecycleInDb(orderId, now);
  const lifecycle = computeOrderLifecycleProjection({
    orderId: order.id,
    placedAt: new Date(order.placedAt),
    currentStatus: order.status,
    events: order.statusEvents,
    now,
    config: simulatorConfig,
  });

  return {
    order,
    lifecycle,
    simulatorConfig,
    catchUpEventsPersisted,
  };
}

export async function simulateAdvanceOrder(
  userId: string,
  orderId: string,
  rawInput?: unknown,
): Promise<OrderLifecycleResponse> {
  const input = SimulateAdvanceOrderRequestSchema.parse(rawInput ?? {});
  const now = new Date();
  const simulatorConfig = resolveOrderSimulatorConfig();

  const updated = await withSerializableTransaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE,
    });
    if (!order) {
      throw new AppError(ERROR_CODES.NOT_FOUND, `Order "${orderId}" was not found`, 404);
    }
    if (order.userId !== userId) {
      throw new AppError(
        ERROR_CODES.FORBIDDEN,
        "You do not have permission to advance this order",
        403,
      );
    }

    const nextStage = resolveNextSimulatedStep(order.status, input.targetStatus);
    const alreadyLogged = order.statusEvents.some((e) => e.status === nextStage);

    return tx.order.update({
      where: { id: order.id },
      data: {
        status: nextStage,
        ...(!alreadyLogged
          ? {
              statusEvents: {
                create: {
                  status: nextStage,
                  timestamp: now,
                  source: "simulator",
                  note: input.note ?? ORDER_STAGE_METADATA[nextStage].defaultEventNote,
                },
              },
            }
          : {}),
      },
      include: ORDER_INCLUDE,
    });
  });

  const orderView = mapOrderRecordToView(updated);
  const lifecycle = computeOrderLifecycleProjection({
    orderId: orderView.id,
    placedAt: new Date(orderView.placedAt),
    currentStatus: orderView.status,
    events: orderView.statusEvents,
    now,
    config: simulatorConfig,
  });

  liveOrderEventBus.publishOrderUpdate({
    order: orderView,
    lifecycle,
    source: "simulator_manual",
  });

  return {
    order: orderView,
    lifecycle,
    simulatorConfig,
    catchUpEventsPersisted: 1,
  };
}

export async function listUserOrders(userId: string, rawQuery?: unknown) {
  const query = OrderListQuerySchema.parse(rawQuery ?? {});
  const { page, limit, skip } = normalizePagination({ page: query.page, limit: query.limit });

  // Step 6.7 — Synchronize non-terminal orders for this user before filtering/paginating
  const activeOrders = await prisma.order.findMany({
    where: { userId, status: { in: ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY"] } },
    select: { id: true, placedAt: true, status: true },
  });
  const now = new Date();
  for (const active of activeOrders) {
    if (deriveSimulatedOrderStatus(active.placedAt, active.status, now) !== active.status) {
      await syncOrderLifecycleInDb(active.id, now);
    }
  }

  const where: Record<string, unknown> = { userId };
  if (query.status) {
    where.status = query.status;
  } else if (query.activeOnly) {
    where.status = { in: ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY"] };
  }

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: { placedAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.order.count({ where }),
  ]);

  return {
    orders: orders.map(mapOrderRecordToView),
    pagination: buildPaginationMeta(page, limit, total),
  };
}

export async function updateOrderStatus(orderId: string, rawInput: unknown): Promise<OrderView> {
  const input = UpdateOrderStatusRequestSchema.parse(rawInput);

  const updated = await withSerializableTransaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new AppError(ERROR_CODES.NOT_FOUND, `Order "${orderId}" was not found`, 404);
    }

    assertValidOrderTransition(order.status, input.status);

    return tx.order.update({
      where: { id: order.id },
      data: {
        status: input.status,
        ...(input.status === "CANCELLED"
          ? { cancelledAt: new Date(), cancelReason: input.note ?? "Cancelled by system" }
          : {}),
        statusEvents: {
          create: {
            status: input.status,
            source: input.source,
            note: input.note ?? `Status transitioned from ${order.status} to ${input.status}.`,
          },
        },
      },
      include: ORDER_INCLUDE,
    });
  });

  const updatedView = mapOrderRecordToView(updated);
  liveOrderEventBus.publishOrderUpdate({
    order: updatedView,
    source: input.source,
    note: input.note,
  });
  return updatedView;
}

export async function cancelOrder(
  userId: string,
  orderId: string,
  rawInput?: unknown,
): Promise<OrderView> {
  const input = CancelOrderRequestSchema.parse(rawInput ?? {});
  const now = new Date();
  const config = resolveOrderSimulatorConfig();

  const updated = await withSerializableTransaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE,
    });
    if (!order) {
      throw new AppError(ERROR_CODES.NOT_FOUND, `Order "${orderId}" was not found`, 404);
    }
    if (order.userId !== userId) {
      throw new AppError(ERROR_CODES.FORBIDDEN, "Cannot cancel another user's order", 403);
    }

    const plan = computeMissingLifecycleEvents({
      placedAt: order.placedAt,
      currentStatus: order.status,
      existingEventStatuses: order.statusEvents.map((e) => e.status),
      now,
      config,
    });

    if (!isOrderCancellable(plan.targetStatus)) {
      throw new AppError(
        ERROR_CODES.CANCELLATION_WINDOW_EXPIRED,
        `Order cannot be cancelled once it is in "${plan.targetStatus}" state.`,
        409,
        { currentStatus: plan.targetStatus },
      );
    }

    return tx.order.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        cancelledAt: now,
        cancelReason: input.reason,
        statusEvents: {
          create: [
            ...plan.missingEvents.map((ev) => ({
              status: ev.status,
              timestamp: ev.timestamp,
              source: ev.source,
              note: ev.note,
            })),
            {
              status: "CANCELLED",
              timestamp: now,
              source: "user",
              note: input.reason,
            },
          ],
        },
      },
      include: ORDER_INCLUDE,
    });
  });

  const cancelledView = mapOrderRecordToView(updated);
  liveOrderEventBus.publishOrderUpdate({
    order: cancelledView,
    source: "user",
    note: input.reason,
  });
  return cancelledView;
}
