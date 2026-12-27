import { describe, expect, it, vi } from "vitest";
import {
  createMcpExecutionContext,
  createTwiggyMcpServer,
  executeMcpToolByName,
  MCP_EIGHT_TOOL_DEFINITIONS,
  MCP_TOOL_DEFINITION_MAP,
  type McpCommerceDependencies,
} from "@twiggy/mcp-server";
import {
  ERROR_CODES,
  McpToolErrorEnvelopeSchema,
  McpToolSuccessEnvelopeSchema,
} from "@twiggy/contracts";
import { AppError } from "@twiggy/shared";

describe("Phase 07 · Step 7.2 — All Eight Mandatory MCP Tools", () => {
  const authUser = {
    userId: "user_mcp_72",
    email: "eval72@eval.twiggy.local",
    isEvalUser: true,
    tokenType: "eval" as const,
  };
  const ctx = createMcpExecutionContext(authUser, "corr_step_7_2");

  const sampleCart = {
    id: "cart_1",
    userId: authUser.userId,
    version: 2,
    cartHash: "a".repeat(64),
    restaurant: {
      id: "R001",
      name: "Spice House",
      city: "Hyderabad",
      cuisine: "South Indian",
      isOpen: true,
      estimatedMinutes: 24,
      distanceKm: 3.1,
    },
    items: [
      {
        id: "ci_1",
        dishId: "D0001",
        dishName: "Mysore Masala Dosa",
        vegType: "veg",
        jainFriendly: false,
        allergens: [],
        allergenNotice: "No listed allergens in dataset",
        unitPrice: 220,
        quantity: 1,
        lineTotal: 220,
        prepMinutes: 10,
        available: true,
      },
    ],
    itemCount: 1,
    totalUnits: 1,
    pricing: {
      currency: "INR",
      subtotal: 220,
      deliveryFee: 30,
      freeDeliveryApplied: false,
      freeDeliveryThreshold: 499,
      taxRatePercent: 5,
      taxAmount: 11,
      total: 261,
      requiresHighValueConfirm: false,
    },
    isValidForCheckout: true,
    issues: [],
    updatedAt: "2026-12-24T10:00:00.000Z",
  };

  const sampleOrder = {
    id: "ord_72",
    userId: authUser.userId,
    confirmationId: "conf_72",
    status: "PLACED" as const,
    isCancellable: true,
    restaurant: { id: "R001", name: "Spice House", city: "Hyderabad" },
    subtotal: 220,
    deliveryFee: 30,
    taxAmount: 11,
    total: 261,
    estimatedMinutes: 24,
    deliveryAddress: "Banjara Hills, Hyderabad",
    placedAt: "2026-12-24T10:05:00.000Z",
    cancelledAt: null,
    cancelReason: null,
    items: [],
    statusEvents: [
      {
        id: "ev_1",
        status: "PLACED" as const,
        timestamp: "2026-12-24T10:05:00.000Z",
        source: "checkout",
        note: "Order placed and accepted by Twiggy.",
      },
    ],
  };

  function makeMockDeps(): McpCommerceDependencies {
    return {
      discoverRestaurants: vi.fn().mockResolvedValue({
        restaurants: [{ id: "R001", name: "Spice House", city: "Hyderabad" }],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      }),
      getRestaurantMenu: vi.fn().mockResolvedValue({
        restaurant: { id: "R001", name: "Spice House" },
        categories: [
          { name: "Dosas, Idli & Tiffins", dishes: [{ id: "D0001", name: "Mysore Masala Dosa" }] },
        ],
      }),
      addCartItem: vi.fn().mockResolvedValue(sampleCart),
      removeCartItemByDishId: vi
        .fn()
        .mockResolvedValue({ ...sampleCart, items: [], itemCount: 0, totalUnits: 0 }),
      viewCart: vi.fn().mockResolvedValue(sampleCart),
      validateCartForCheckout: vi.fn().mockResolvedValue(sampleCart),
      previewOrder: vi.fn().mockResolvedValue({
        confirmationId: "conf_72",
        expiresAt: "2026-12-24T10:10:00.000Z",
        expiresInSeconds: 300,
        cartVersion: 2,
        cartHash: "a".repeat(64),
        restaurant: sampleCart.restaurant,
        deliveryAddress: "Banjara Hills, Hyderabad",
        items: sampleCart.items,
        pricing: sampleCart.pricing,
        requiresHighValueConfirm: false,
        warnings: [],
      }),
      placeOrder: vi.fn().mockResolvedValue(sampleOrder),
      getOrderById: vi.fn().mockResolvedValue(sampleOrder),
      cancelOrder: vi.fn().mockResolvedValue({
        ...sampleOrder,
        status: "CANCELLED",
        isCancellable: false,
        cancelledAt: "2026-12-24T10:05:10.000Z",
        cancelReason: "User changed mind",
      }),
    };
  }

  it("defines all 8 tools with accurate MCP 2025-03-26 readOnly/destructive annotations", () => {
    expect(MCP_EIGHT_TOOL_DEFINITIONS).toHaveLength(8);
    expect(MCP_TOOL_DEFINITION_MAP.search_restaurants.annotations.readOnlyHint).toBe(true);
    expect(MCP_TOOL_DEFINITION_MAP.get_menu.annotations.readOnlyHint).toBe(true);
    expect(MCP_TOOL_DEFINITION_MAP.view_cart.annotations.readOnlyHint).toBe(true);
    expect(MCP_TOOL_DEFINITION_MAP.track_order.annotations.readOnlyHint).toBe(true);
    expect(MCP_TOOL_DEFINITION_MAP.place_order.annotations.destructiveHint).toBe(true);
    expect(MCP_TOOL_DEFINITION_MAP.cancel_order.annotations.destructiveHint).toBe(true);
    expect(MCP_TOOL_DEFINITION_MAP.search_restaurants.untrustedCatalogOutput).toBe(true);
    expect(MCP_TOOL_DEFINITION_MAP.get_menu.untrustedCatalogOutput).toBe(true);
  });

  it("01 & 02: search_restaurants and get_menu forward full diet/allergen/ETA filters with untrusted framing", async () => {
    const deps = makeMockDeps();

    const r1 = await executeMcpToolByName(
      "search_restaurants",
      {
        city: "Hyderabad",
        diet: "veg",
        excludeAllergens: ["peanuts"],
        maxBudget: 300,
        maxEtaMinutes: 30,
        minSpiceLevel: 4,
        sortBy: "eta_asc",
      },
      ctx,
      deps,
    );
    const parsed1 = McpToolSuccessEnvelopeSchema.parse(r1.structuredContent);
    expect(parsed1._security?.trustLevel).toBe("UNTRUSTED_CATALOG_DATA");
    expect(deps.discoverRestaurants).toHaveBeenCalledWith(
      expect.objectContaining({
        city: "Hyderabad",
        diet: "veg",
        excludeAllergens: ["peanuts"],
        maxBudget: 300,
        maxEtaMinutes: 30,
        sortBy: "eta_asc",
      }),
      { userId: authUser.userId },
    );

    const r2 = await executeMcpToolByName(
      "get_menu",
      { restaurantId: "R001", diet: "jain", excludeAllergens: ["dairy"], eligibleOnly: true },
      ctx,
      deps,
    );
    const parsed2 = McpToolSuccessEnvelopeSchema.parse(r2.structuredContent);
    expect(parsed2._security?.trustLevel).toBe("UNTRUSTED_CATALOG_DATA");
    expect(deps.getRestaurantMenu).toHaveBeenCalledWith(
      "R001",
      expect.objectContaining({ diet: "jain", excludeAllergens: ["dairy"], eligibleOnly: true }),
      { userId: authUser.userId },
    );
  });

  it("03 & 04: add_to_cart supports add, set, quantity=0 removal, and view_cart supports live budget validation", async () => {
    const deps = makeMockDeps();

    // Add dish
    const added = await executeMcpToolByName(
      "add_to_cart",
      { dishId: "D0001", quantity: 2, mode: "set", replaceCartOnRestaurantMismatch: true },
      ctx,
      deps,
    );
    expect(McpToolSuccessEnvelopeSchema.parse(added.structuredContent).data.action).toBe("set");
    expect(deps.addCartItem).toHaveBeenCalledWith(
      authUser.userId,
      expect.objectContaining({
        dishId: "D0001",
        quantity: 2,
        replaceCartOnRestaurantMismatch: true,
      }),
      ctx.correlationId,
    );

    // quantity === 0 cleanly calls removeCartItemByDishId instead of failing AddCartItemRequestSchema!
    const removed = await executeMcpToolByName(
      "add_to_cart",
      { dishId: "D0001", quantity: 0, mode: "set" },
      ctx,
      deps,
    );
    expect(McpToolSuccessEnvelopeSchema.parse(removed.structuredContent).data.action).toBe(
      "removed",
    );
    expect(deps.removeCartItemByDishId).toHaveBeenCalledWith(authUser.userId, "D0001");

    // view_cart standard vs requestedBudget live validation
    await executeMcpToolByName("view_cart", {}, ctx, deps);
    expect(deps.viewCart).toHaveBeenCalledWith(authUser.userId);

    await executeMcpToolByName(
      "view_cart",
      { requestedBudget: 300, requestedAllergens: ["peanut"] },
      ctx,
      deps,
    );
    expect(deps.validateCartForCheckout).toHaveBeenCalledWith(
      authUser.userId,
      expect.objectContaining({ requestedBudget: 300, requestedAllergens: ["peanut"] }),
    );
  });

  it("05, 06, 07 & 08: preview_order, place_order, track_order (with lifecycle projection) & cancel_order", async () => {
    const deps = makeMockDeps();

    const prev = await executeMcpToolByName(
      "preview_order",
      { requestedBudget: 300, budgetOverrideConfirmed: false, addressId: "addr_1" },
      ctx,
      deps,
    );
    expect(McpToolSuccessEnvelopeSchema.parse(prev.structuredContent).data.confirmationId).toBe(
      "conf_72",
    );

    const placed = await executeMcpToolByName(
      "place_order",
      { confirmationId: "conf_72", highValueConfirmed: false, addressId: "addr_1" },
      ctx,
      deps,
    );
    expect(McpToolSuccessEnvelopeSchema.parse(placed.structuredContent).data.id).toBe("ord_72");

    const tracked = await executeMcpToolByName(
      "track_order",
      { orderId: "ord_72", includeLifecycleProjection: true },
      ctx,
      deps,
    );
    const trackedEnv = McpToolSuccessEnvelopeSchema.parse(tracked.structuredContent);
    expect(trackedEnv.data.status).toBe("PLACED");
    expect((trackedEnv.data.lifecycle as { progressPercent: number }).progressPercent).toBe(10);

    const cancelled = await executeMcpToolByName(
      "cancel_order",
      { orderId: "ord_72", reason: "User changed mind" },
      ctx,
      deps,
    );
    expect(McpToolSuccessEnvelopeSchema.parse(cancelled.structuredContent).data.status).toBe(
      "CANCELLED",
    );
  });

  it("propagates PolicyEngine & confirmation errors cleanly as structured isError envelopes", async () => {
    const deps = makeMockDeps();
    (deps.addCartItem as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new AppError(ERROR_CODES.DIET_VIOLATION, "Non-veg dish violates Jain profile", 422),
    );
    (deps.placeOrder as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new AppError(
        ERROR_CODES.HIGH_VALUE_CONFIRMATION_REQUIRED,
        "Orders above ₹2,000 require renewed confirmation",
        422,
      ),
    );

    const dietErr = await executeMcpToolByName(
      "add_to_cart",
      { dishId: "D_NV", quantity: 1 },
      ctx,
      deps,
    );
    expect(dietErr.isError).toBe(true);
    const parsedDietErr = McpToolErrorEnvelopeSchema.parse(dietErr.structuredContent);
    expect(parsedDietErr.error.code).toBe("DIET_VIOLATION");

    const hvErr = await executeMcpToolByName(
      "place_order",
      { confirmationId: "conf_hv", highValueConfirmed: false },
      ctx,
      deps,
    );
    expect(hvErr.isError).toBe(true);
    const parsedHvErr = McpToolErrorEnvelopeSchema.parse(hvErr.structuredContent);
    expect(parsedHvErr.error.code).toBe("HIGH_VALUE_CONFIRMATION_REQUIRED");

    // Verify McpServer accepts injected deps cleanly
    const server = createTwiggyMcpServer(authUser, "corr_injected", deps);
    expect(server).toBeDefined();
  });
});
