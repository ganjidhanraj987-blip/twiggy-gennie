import {
  addCartItem,
  cancelOrder,
  computeOrderLifecycleProjection,
  discoverRestaurants,
  getOrderById,
  getRestaurantMenu,
  placeOrder,
  previewOrder,
  removeCartItemByDishId,
  resolveOrderSimulatorConfig,
  validateCartForCheckout,
  viewCart,
} from "@twiggy/commerce";
import {
  AddToCartInputSchema,
  CancelOrderInputSchema,
  GetMenuInputSchema,
  PlaceOrderInputSchema,
  PreviewOrderInputSchema,
  SearchRestaurantsInputSchema,
  TrackOrderInputSchema,
  UNTRUSTED_CATALOG_TRUST_LEVEL,
  ViewCartInputSchema,
  type McpToolName,
} from "@twiggy/contracts";
import type { McpExecutionContext } from "../auth";
import { buildMcpToolErrorResult, buildMcpToolSuccessResult } from "../errors";
import type { McpCommerceDependencies } from "./types";

export const DEFAULT_MCP_COMMERCE_DEPS: McpCommerceDependencies = {
  discoverRestaurants,
  getRestaurantMenu,
  addCartItem,
  removeCartItemByDishId,
  viewCart,
  validateCartForCheckout,
  previewOrder,
  placeOrder,
  getOrderById,
  cancelOrder,
};

/**
 * Pure, dependency-injectable executors for all 8 mandatory Twiggy MCP tools.
 * Each executor strictly parses inputs via shared Zod contracts, delegates to
 * `@twiggy/commerce` + `@twiggy/policy-engine`, and emits MCP 2025-03-26 structured outputs.
 */
export async function executeSearchRestaurantsTool(
  rawArgs: unknown,
  ctx: McpExecutionContext,
  deps: Pick<McpCommerceDependencies, "discoverRestaurants"> = DEFAULT_MCP_COMMERCE_DEPS,
) {
  const startedAt = Date.now();
  try {
    const args = SearchRestaurantsInputSchema.parse(rawArgs ?? {});
    const res = await deps.discoverRestaurants(args, { userId: ctx.authUser.userId });
    return buildMcpToolSuccessResult(
      "search_restaurants",
      {
        ...(res as unknown as Record<string, unknown>),
        _trustLevel: UNTRUSTED_CATALOG_TRUST_LEVEL,
      },
      ctx,
      startedAt,
      { untrustedCatalog: true },
    );
  } catch (err) {
    return buildMcpToolErrorResult("search_restaurants", err, ctx, startedAt);
  }
}

export async function executeGetMenuTool(
  rawArgs: unknown,
  ctx: McpExecutionContext,
  deps: Pick<McpCommerceDependencies, "getRestaurantMenu"> = DEFAULT_MCP_COMMERCE_DEPS,
) {
  const startedAt = Date.now();
  try {
    const { restaurantId, ...menuFilters } = GetMenuInputSchema.parse(rawArgs ?? {});
    const res = await deps.getRestaurantMenu(restaurantId, menuFilters, {
      userId: ctx.authUser.userId,
    });
    return buildMcpToolSuccessResult(
      "get_menu",
      {
        ...(res as unknown as Record<string, unknown>),
        _trustLevel: UNTRUSTED_CATALOG_TRUST_LEVEL,
      },
      ctx,
      startedAt,
      { untrustedCatalog: true },
    );
  } catch (err) {
    return buildMcpToolErrorResult("get_menu", err, ctx, startedAt);
  }
}

export async function executeAddToCartTool(
  rawArgs: unknown,
  ctx: McpExecutionContext,
  deps: Pick<
    McpCommerceDependencies,
    "addCartItem" | "removeCartItemByDishId"
  > = DEFAULT_MCP_COMMERCE_DEPS,
) {
  const startedAt = Date.now();
  try {
    const args = AddToCartInputSchema.parse(rawArgs ?? {});
    // Step 7.2 fix: quantity === 0 cleanly removes the dish from the authenticated user's cart
    const res =
      args.quantity === 0
        ? await deps.removeCartItemByDishId(ctx.authUser.userId, args.dishId)
        : await deps.addCartItem(ctx.authUser.userId, args, ctx.correlationId);

    return buildMcpToolSuccessResult(
      "add_to_cart",
      {
        action: args.quantity === 0 ? "removed" : args.mode === "set" ? "set" : "added",
        cart: res,
      },
      ctx,
      startedAt,
    );
  } catch (err) {
    return buildMcpToolErrorResult("add_to_cart", err, ctx, startedAt);
  }
}

export async function executeViewCartTool(
  rawArgs: unknown,
  ctx: McpExecutionContext,
  deps: Pick<
    McpCommerceDependencies,
    "viewCart" | "validateCartForCheckout"
  > = DEFAULT_MCP_COMMERCE_DEPS,
) {
  const startedAt = Date.now();
  try {
    const args = ViewCartInputSchema.parse(rawArgs ?? {});
    const hasValidationOverrides =
      args.requestedBudget !== undefined ||
      (args.requestedAllergens !== undefined && args.requestedAllergens.length > 0) ||
      args.failClosedOnUnverifiedEmpty === true;

    const cart = hasValidationOverrides
      ? await deps.validateCartForCheckout(ctx.authUser.userId, args)
      : await deps.viewCart(ctx.authUser.userId);

    return buildMcpToolSuccessResult(
      "view_cart",
      cart as unknown as Record<string, unknown>,
      ctx,
      startedAt,
    );
  } catch (err) {
    return buildMcpToolErrorResult("view_cart", err, ctx, startedAt);
  }
}

export async function executePreviewOrderTool(
  rawArgs: unknown,
  ctx: McpExecutionContext,
  deps: Pick<McpCommerceDependencies, "previewOrder"> = DEFAULT_MCP_COMMERCE_DEPS,
) {
  const startedAt = Date.now();
  try {
    const args = PreviewOrderInputSchema.parse(rawArgs ?? {});
    const preview = await deps.previewOrder(ctx.authUser.userId, args, ctx.correlationId);
    return buildMcpToolSuccessResult(
      "preview_order",
      preview as unknown as Record<string, unknown>,
      ctx,
      startedAt,
    );
  } catch (err) {
    return buildMcpToolErrorResult("preview_order", err, ctx, startedAt);
  }
}

export async function executePlaceOrderTool(
  rawArgs: unknown,
  ctx: McpExecutionContext,
  deps: Pick<McpCommerceDependencies, "placeOrder"> = DEFAULT_MCP_COMMERCE_DEPS,
) {
  const startedAt = Date.now();
  try {
    const args = PlaceOrderInputSchema.parse(rawArgs ?? {});
    const order = await deps.placeOrder(ctx.authUser.userId, args, ctx.correlationId);
    return buildMcpToolSuccessResult(
      "place_order",
      order as unknown as Record<string, unknown>,
      ctx,
      startedAt,
    );
  } catch (err) {
    return buildMcpToolErrorResult("place_order", err, ctx, startedAt);
  }
}

export async function executeTrackOrderTool(
  rawArgs: unknown,
  ctx: McpExecutionContext,
  deps: Pick<McpCommerceDependencies, "getOrderById"> = DEFAULT_MCP_COMMERCE_DEPS,
) {
  const startedAt = Date.now();
  try {
    const args = TrackOrderInputSchema.parse(rawArgs ?? {});
    const order = await deps.getOrderById(ctx.authUser.userId, args.orderId);
    const payload: Record<string, unknown> = {
      ...(order as unknown as Record<string, unknown>),
    };

    if (args.includeLifecycleProjection) {
      payload.lifecycle = computeOrderLifecycleProjection({
        orderId: order.id,
        placedAt: new Date(order.placedAt),
        currentStatus: order.status,
        events: order.statusEvents,
        config: resolveOrderSimulatorConfig(),
      });
    }

    return buildMcpToolSuccessResult("track_order", payload, ctx, startedAt);
  } catch (err) {
    return buildMcpToolErrorResult("track_order", err, ctx, startedAt);
  }
}

export async function executeCancelOrderTool(
  rawArgs: unknown,
  ctx: McpExecutionContext,
  deps: Pick<McpCommerceDependencies, "cancelOrder"> = DEFAULT_MCP_COMMERCE_DEPS,
) {
  const startedAt = Date.now();
  try {
    const args = CancelOrderInputSchema.parse(rawArgs ?? {});
    const order = await deps.cancelOrder(ctx.authUser.userId, args.orderId, {
      reason: args.reason,
    });
    return buildMcpToolSuccessResult(
      "cancel_order",
      order as unknown as Record<string, unknown>,
      ctx,
      startedAt,
    );
  } catch (err) {
    return buildMcpToolErrorResult("cancel_order", err, ctx, startedAt);
  }
}

/**
 * Unified dispatcher across all 8 MCP tools — used by `registerMcpRoute`, automated
 * integration tests, and Phase 11 evaluation adapters.
 */
export async function executeMcpToolByName(
  toolName: McpToolName,
  rawArgs: unknown,
  ctx: McpExecutionContext,
  deps: McpCommerceDependencies = DEFAULT_MCP_COMMERCE_DEPS,
) {
  switch (toolName) {
    case "search_restaurants":
      return executeSearchRestaurantsTool(rawArgs, ctx, deps);
    case "get_menu":
      return executeGetMenuTool(rawArgs, ctx, deps);
    case "add_to_cart":
      return executeAddToCartTool(rawArgs, ctx, deps);
    case "view_cart":
      return executeViewCartTool(rawArgs, ctx, deps);
    case "preview_order":
      return executePreviewOrderTool(rawArgs, ctx, deps);
    case "place_order":
      return executePlaceOrderTool(rawArgs, ctx, deps);
    case "track_order":
      return executeTrackOrderTool(rawArgs, ctx, deps);
    case "cancel_order":
      return executeCancelOrderTool(rawArgs, ctx, deps);
  }
}
