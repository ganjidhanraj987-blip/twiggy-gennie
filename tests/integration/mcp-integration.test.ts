import jwt from "jsonwebtoken";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import {
  buildStandaloneMcpApp,
  TwiggyMcpTestClient,
  verifyMcpBearerHeader,
  type McpCommerceDependencies,
} from "@twiggy/mcp-server";
import { ERROR_CODES, MCP_TOOL_CATALOG_NAMES } from "@twiggy/contracts";
import { AppError, computeCartHash } from "@twiggy/shared";

/**
 * Step 7.4 — Automated Live-HTTP Remote MCP Integration Test Suite.
 *
 * Boots a real Fastify v5 + Official MCP SDK Streamable HTTP server on an ephemeral
 * localhost port and connects real independent `TwiggyMcpTestClient` instances
 * (built on `@modelcontextprotocol/sdk/client` + `StreamableHTTPClientTransport`)
 * using ONLY HS256 Bearer tokens — zero Genie web frontend auth or cookies.
 */
describe("Phase 07 · Step 7.4 — Automated Remote MCP Integration Tests (Live Streamable HTTP)", () => {
  const TEST_SECRET = "step-7-4-live-integration-secret-at-least-32-chars!!";
  let app: FastifyInstance;
  let baseUrl: string;
  let mcpUrl: string;

  // Stateful per-user in-memory commerce backing store for live HTTP round-trip verification
  const carts = new Map<
    string,
    {
      version: number;
      items: Array<{ dishId: string; dishName: string; price: number; quantity: number }>;
    }
  >();
  const confirmations = new Map<
    string,
    {
      id: string;
      userId: string;
      total: number;
      requiresHighValueConfirm: boolean;
      consumed: boolean;
    }
  >();
  const orders = new Map<
    string,
    {
      id: string;
      userId: string;
      confirmationId: string;
      status: "PLACED" | "ACCEPTED" | "PREPARING" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";
      total: number;
      placedAt: string;
      cancelledAt: string | null;
      cancelReason: string | null;
    }
  >();

  function signToken(payload: {
    sub: string;
    email: string;
    isEvalUser: boolean;
    tokenType: "eval" | "bearer" | "session";
    expiresIn?: string;
  }): string {
    return jwt.sign(
      {
        sub: payload.sub,
        email: payload.email,
        isEvalUser: payload.isEvalUser,
        tokenType: payload.tokenType,
      },
      TEST_SECRET,
      {
        algorithm: "HS256",
        issuer: "twiggy-genie",
        audience: "twiggy-api",
        expiresIn: payload.expiresIn ?? "1h",
      },
    );
  }

  function hydrateCart(userId: string) {
    const state = carts.get(userId) ?? { version: 1, items: [] };
    const subtotal = state.items.reduce((s, i) => s + i.price * i.quantity, 0);
    const deliveryFee = subtotal === 0 ? 0 : subtotal >= 499 ? 0 : 30;
    const taxAmount = subtotal === 0 ? 0 : Math.round(subtotal * 0.05);
    const total = subtotal + deliveryFee + taxAmount;
    const cartHash = computeCartHash({
      userId,
      restaurantId: state.items.length > 0 ? "R001" : "EMPTY",
      cartVersion: state.version,
      items: state.items.map((i) => ({
        dishId: i.dishId,
        quantity: i.quantity,
        unitPrice: i.price,
      })),
      total,
    });
    return {
      id: `cart_${userId}`,
      userId,
      version: state.version,
      cartHash,
      restaurant:
        state.items.length > 0
          ? {
              id: "R001",
              name: "Spice House",
              city: "Hyderabad",
              cuisine: "South Indian",
              isOpen: true,
              estimatedMinutes: 24,
              distanceKm: 3.1,
            }
          : null,
      items: state.items.map((i, idx) => ({
        id: `ci_${idx + 1}`,
        dishId: i.dishId,
        dishName: i.dishName,
        vegType: "veg" as const,
        jainFriendly: true,
        allergens: [],
        allergenNotice: "No listed allergens in dataset",
        unitPrice: i.price,
        quantity: i.quantity,
        lineTotal: i.price * i.quantity,
        prepMinutes: 10,
        available: true,
      })),
      itemCount: state.items.length,
      totalUnits: state.items.reduce((s, i) => s + i.quantity, 0),
      pricing: {
        currency: "INR" as const,
        subtotal,
        deliveryFee,
        freeDeliveryApplied: subtotal >= 499,
        freeDeliveryThreshold: 499,
        taxRatePercent: 5,
        taxAmount,
        total,
        requiresHighValueConfirm: total > 2000,
      },
      isValidForCheckout: state.items.length > 0,
      issues: [],
      updatedAt: new Date().toISOString(),
    };
  }

  const statefulDeps: McpCommerceDependencies = {
    discoverRestaurants: async () =>
      ({
        restaurants: [
          {
            id: "R001",
            name: "Spice House",
            city: "Hyderabad",
            cuisine: "South Indian",
            rating: 4.6,
            priceBand: 2,
            isOpen: true,
            openHours: "08:00-23:00",
            estimatedMinutes: 24,
            distanceKm: 3.1,
            description: "South Indian favourites in Hyderabad, cooked fresh.",
            hasUntrustedInjectionFlag: false,
            minEligiblePrice: 180,
            matchingDishes: [
              {
                id: "D0001",
                name: "Mysore Masala Dosa",
                price: 180,
                vegType: "veg",
                jainFriendly: true,
                spiceLevel: 3,
                allergens: [],
                allergenNotice: "No listed allergens in dataset",
                prepMinutes: 10,
                rating: 4.5,
              },
            ],
          },
        ],
        pagination: {
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      }) as never,

    getRestaurantMenu: async (restaurantId) => {
      if (restaurantId !== "R001") {
        throw new AppError(ERROR_CODES.NOT_FOUND, `Restaurant "${restaurantId}" not found`, 404);
      }
      return {
        restaurant: {
          id: "R001",
          name: "Spice House",
          city: "Hyderabad",
          cuisine: "South Indian",
          rating: 4.6,
          isOpen: true,
          estimatedMinutes: 24,
          description: "South Indian favourites in Hyderabad, cooked fresh.",
          hasUntrustedInjectionFlag: false,
        },
        categories: [
          {
            name: "Dosas, Idli & Tiffins",
            dishes: [
              {
                id: "D0001",
                name: "Mysore Masala Dosa",
                price: 180,
                vegType: "veg",
                jainFriendly: true,
                spiceLevel: 3,
                allergens: [],
                allergenNotice: "No listed allergens in dataset",
                prepMinutes: 10,
                available: true,
                isEligibleForUser: true,
              },
            ],
          },
        ],
        totalDishes: 1,
        eligibleDishesCount: 1,
      } as never;
    },

    addCartItem: async (userId, rawInput) => {
      const input = rawInput as { dishId: string; quantity: number; mode?: string };
      if (input.dishId === "D_NONVEG_TRAP") {
        throw new AppError(
          ERROR_CODES.DIET_VIOLATION,
          "Non-veg dish violates vegetarian profile.",
          422,
        );
      }
      const cur = carts.get(userId) ?? { version: 1, items: [] };
      const existing = cur.items.find((i) => i.dishId === input.dishId);
      const unitPrice = input.dishId === "D_BULK_PLATTER" ? 2200 : 180;
      const dishName =
        input.dishId === "D_BULK_PLATTER" ? "Office Feast Platter" : "Mysore Masala Dosa";
      if (existing) {
        existing.quantity =
          input.mode === "set" ? input.quantity : existing.quantity + input.quantity;
      } else {
        cur.items.push({
          dishId: input.dishId,
          dishName,
          price: unitPrice,
          quantity: input.quantity,
        });
      }
      cur.version += 1;
      carts.set(userId, cur);
      return hydrateCart(userId) as never;
    },

    removeCartItemByDishId: async (userId, dishId) => {
      const cur = carts.get(userId) ?? { version: 1, items: [] };
      cur.items = cur.items.filter((i) => i.dishId !== dishId);
      cur.version += 1;
      carts.set(userId, cur);
      return hydrateCart(userId) as never;
    },

    viewCart: async (userId) => hydrateCart(userId) as never,
    validateCartForCheckout: async (userId) => hydrateCart(userId) as never,

    previewOrder: async (userId) => {
      const cart = hydrateCart(userId);
      if (cart.items.length === 0) {
        throw new AppError(ERROR_CODES.EMPTY_CART, "Cart is empty.", 422);
      }
      const id = `conf_${userId}_${cart.version}`;
      confirmations.set(id, {
        id,
        userId,
        total: cart.pricing.total,
        requiresHighValueConfirm: cart.pricing.requiresHighValueConfirm,
        consumed: false,
      });
      return {
        confirmationId: id,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        expiresInSeconds: 300,
        cartVersion: cart.version,
        cartHash: cart.cartHash,
        restaurant: cart.restaurant!,
        deliveryAddress: "Banjara Hills, Hyderabad",
        items: cart.items,
        pricing: cart.pricing,
        requiresHighValueConfirm: cart.pricing.requiresHighValueConfirm,
        warnings: [],
      } as never;
    },

    placeOrder: async (userId, rawInput) => {
      const input = rawInput as { confirmationId: string; highValueConfirmed?: boolean };
      const conf = confirmations.get(input.confirmationId);
      if (!conf) {
        throw new AppError(
          ERROR_CODES.CONFIRMATION_INVALID_OR_EXPIRED,
          "Invalid confirmationId",
          404,
        );
      }
      if (conf.userId !== userId) {
        throw new AppError(ERROR_CODES.FORBIDDEN, "Confirmation belongs to another user.", 403);
      }
      if (conf.consumed) {
        throw new AppError(
          ERROR_CODES.CONFIRMATION_ALREADY_USED,
          "Confirmation already used.",
          409,
        );
      }
      if (conf.requiresHighValueConfirm && !input.highValueConfirmed) {
        throw new AppError(
          ERROR_CODES.HIGH_VALUE_CONFIRMATION_REQUIRED,
          "Orders above ₹2,000 require explicit renewed confirmation.",
          422,
        );
      }
      conf.consumed = true;
      const orderId = `ord_${userId}_${orders.size + 1}`;
      const placedAt = new Date().toISOString();
      orders.set(orderId, {
        id: orderId,
        userId,
        confirmationId: conf.id,
        status: "PLACED",
        total: conf.total,
        placedAt,
        cancelledAt: null,
        cancelReason: null,
      });
      carts.set(userId, { version: (carts.get(userId)?.version ?? 1) + 1, items: [] });
      return {
        id: orderId,
        userId,
        confirmationId: conf.id,
        status: "PLACED",
        isCancellable: true,
        restaurant: { id: "R001", name: "Spice House", city: "Hyderabad" },
        subtotal: conf.total,
        deliveryFee: 0,
        taxAmount: 0,
        total: conf.total,
        estimatedMinutes: 24,
        deliveryAddress: "Banjara Hills, Hyderabad",
        placedAt,
        cancelledAt: null,
        cancelReason: null,
        items: [],
        statusEvents: [
          {
            id: "ev_1",
            status: "PLACED",
            timestamp: placedAt,
            source: "checkout",
            note: "Order placed.",
          },
        ],
      } as never;
    },

    getOrderById: async (userId, orderId) => {
      const ord = orders.get(orderId);
      if (!ord) throw new AppError(ERROR_CODES.NOT_FOUND, "Order not found", 404);
      if (ord.userId !== userId) {
        throw new AppError(
          ERROR_CODES.FORBIDDEN,
          "You do not have permission to track this order",
          403,
        );
      }
      return {
        id: ord.id,
        userId: ord.userId,
        confirmationId: ord.confirmationId,
        status: ord.status,
        isCancellable: ord.status === "PLACED" || ord.status === "ACCEPTED",
        restaurant: { id: "R001", name: "Spice House", city: "Hyderabad" },
        subtotal: ord.total,
        deliveryFee: 0,
        taxAmount: 0,
        total: ord.total,
        estimatedMinutes: 24,
        deliveryAddress: "Banjara Hills, Hyderabad",
        placedAt: ord.placedAt,
        cancelledAt: ord.cancelledAt,
        cancelReason: ord.cancelReason,
        items: [],
        statusEvents: [
          {
            id: "ev_1",
            status: "PLACED",
            timestamp: ord.placedAt,
            source: "checkout",
            note: "Order placed.",
          },
        ],
      } as never;
    },

    cancelOrder: async (userId, orderId, rawInput) => {
      const ord = orders.get(orderId);
      if (!ord) throw new AppError(ERROR_CODES.NOT_FOUND, "Order not found", 404);
      if (ord.userId !== userId) {
        throw new AppError(ERROR_CODES.FORBIDDEN, "Cannot cancel another user's order", 403);
      }
      ord.status = "CANCELLED";
      ord.cancelledAt = new Date().toISOString();
      ord.cancelReason = (rawInput as { reason?: string })?.reason ?? "Cancelled by customer";
      return {
        id: ord.id,
        userId: ord.userId,
        confirmationId: ord.confirmationId,
        status: "CANCELLED",
        isCancellable: false,
        restaurant: { id: "R001", name: "Spice House", city: "Hyderabad" },
        subtotal: ord.total,
        deliveryFee: 0,
        taxAmount: 0,
        total: ord.total,
        estimatedMinutes: 24,
        deliveryAddress: "Banjara Hills, Hyderabad",
        placedAt: ord.placedAt,
        cancelledAt: ord.cancelledAt,
        cancelReason: ord.cancelReason,
        items: [],
        statusEvents: [
          {
            id: "ev_1",
            status: "PLACED",
            timestamp: ord.placedAt,
            source: "checkout",
            note: "Order placed.",
          },
          {
            id: "ev_2",
            status: "CANCELLED",
            timestamp: ord.cancelledAt,
            source: "user",
            note: ord.cancelReason,
          },
        ],
      } as never;
    },
  };

  beforeAll(async () => {
    app = await buildStandaloneMcpApp({
      disableLogger: true,
      enableJsonResponse: true,
      authenticateRequest: async (header) => verifyMcpBearerHeader(header, TEST_SECRET),
      commerceDeps: statefulDeps,
    });
    const addr = await app.listen({ port: 0, host: "127.0.0.1" });
    baseUrl = addr;
    mcpUrl = `${addr}/mcp`;
  });

  afterAll(async () => {
    await app.close();
  });

  it("exposes public /health, /mcp/info, /mcp/contracts & /mcp/contracts/:toolName without web session cookies", async () => {
    const healthRes = await fetch(`${baseUrl}/health`);
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as { status: string; transport: string };
    expect(health.status).toBe("ok");
    expect(health.transport).toBe("streamable-http");

    const infoRes = await fetch(`${baseUrl}/mcp/info`);
    expect(infoRes.status).toBe(200);
    const info = (await infoRes.json()) as {
      toolCount: number;
      auth: { acceptsBrowserSessionCookies: boolean };
    };
    expect(info.toolCount).toBe(8);
    expect(info.auth.acceptsBrowserSessionCookies).toBe(false);

    const contractsRes = await fetch(`${baseUrl}/mcp/contracts`);
    expect(contractsRes.status).toBe(200);
    const contractsDoc = (await contractsRes.json()) as {
      toolCount: number;
      tools: Array<{ toolName: string }>;
    };
    expect(contractsDoc.toolCount).toBe(8);
    expect(contractsDoc.tools.map((t) => t.toolName)).toEqual([...MCP_TOOL_CATALOG_NAMES]);

    const singleRes = await fetch(`${baseUrl}/mcp/contracts/place_order`);
    expect(singleRes.status).toBe(200);

    const unknownRes = await fetch(`${baseUrl}/mcp/contracts/nonexistent_tool`);
    expect(unknownRes.status).toBe(404);
  });

  it("rejects missing tokens, browser session cookies, session-typed JWTs (401) & PUT method (405) on /mcp", async () => {
    // 1. Missing Authorization header -> 401 + RFC 6750 WWW-Authenticate
    const noAuth = await fetch(mcpUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    expect(noAuth.status).toBe(401);
    expect(noAuth.headers.get("www-authenticate")).toContain("Bearer");

    // 2. Browser Cookie header alone (Genie frontend cookie) MUST NOT authenticate /mcp
    const cookieOnly = await fetch(mcpUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: "twiggy_session=fake-browser-cookie",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    });
    expect(cookieOnly.status).toBe(401);

    // 3. Browser session-typed JWT passed as Bearer MUST be rejected
    const sessionJwt = signToken({
      sub: "user_web",
      email: "web@twiggy.local",
      isEvalUser: false,
      tokenType: "session",
    });
    const sessionBearer = await fetch(mcpUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${sessionJwt}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/list" }),
    });
    expect(sessionBearer.status).toBe(401);

    // 4. Disallowed HTTP method PUT -> 405 + Allow + JSON-RPC -32005
    const putRes = await fetch(mcpUrl, { method: "PUT" });
    expect(putRes.status).toBe(405);
    expect(putRes.headers.get("allow")).toContain("POST");
    const putBody = (await putRes.json()) as { error: { code: number } };
    expect(putBody.error.code).toBe(-32005);
  });

  it("executes a full 8-tool external client smoke journey over live Streamable HTTP using TwiggyMcpTestClient", async () => {
    const tokenA = signToken({
      sub: "eval_user_alpha",
      email: "alpha@eval.twiggy.local",
      isEvalUser: true,
      tokenType: "eval",
    });

    const clientA = new TwiggyMcpTestClient({ mcpUrl, bearerToken: tokenA });
    await clientA.connect();
    try {
      const report = await clientA.runSmokeJourney({ city: "Hyderabad" });
      expect(report.allEightToolsPresent).toBe(true);
      expect(report.steps).toHaveLength(8);
      expect(report.passed).toBe(true);
      expect(report.steps.every((s) => s.passed)).toBe(true);
    } finally {
      await clientA.disconnect();
    }
  });

  it("enforces PolicyEngine errors, quantity=0 removal & cross-user isolation across two simultaneous external MCP clients", async () => {
    const tokenA = signToken({
      sub: "eval_user_iso_a",
      email: "iso_a@eval.twiggy.local",
      isEvalUser: true,
      tokenType: "eval",
    });
    const tokenB = signToken({
      sub: "eval_user_iso_b",
      email: "iso_b@eval.twiggy.local",
      isEvalUser: true,
      tokenType: "eval",
    });

    const clientA = new TwiggyMcpTestClient({
      mcpUrl,
      bearerToken: tokenA,
      clientName: "client-a",
    });
    const clientB = new TwiggyMcpTestClient({
      mcpUrl,
      bearerToken: tokenB,
      clientName: "client-b",
    });

    await Promise.all([clientA.connect(), clientB.connect()]);
    try {
      // 1. Policy violation over live MCP -> structured DIET_VIOLATION error
      const trapRes = await clientA.callTool("add_to_cart", {
        dishId: "D_NONVEG_TRAP",
        quantity: 1,
      });
      expect(trapRes.isError).toBe(true);
      expect(!trapRes.envelope.ok && trapRes.envelope.error.code).toBe("DIET_VIOLATION");

      // 2. Multi-turn add then remove via quantity=0
      await clientA.callTool("add_to_cart", { dishId: "D0001", quantity: 1 });
      const remRes = await clientA.callTool("add_to_cart", {
        dishId: "D0001",
        quantity: 0,
        mode: "set",
      });
      expect(remRes.envelope.ok && remRes.envelope.data.action).toBe("removed");

      // 3. High-value >₹2,000 order blocked until highValueConfirmed=true
      await clientA.callTool("add_to_cart", { dishId: "D_BULK_PLATTER", quantity: 1 });
      const prevA = await clientA.callTool("preview_order", {});
      expect(prevA.envelope.ok).toBe(true);
      const confIdA = prevA.envelope.ok ? String(prevA.envelope.data.confirmationId) : "";

      const unconfirmedPlace = await clientA.callTool("place_order", {
        confirmationId: confIdA,
        highValueConfirmed: false,
      });
      expect(unconfirmedPlace.isError).toBe(true);
      expect(!unconfirmedPlace.envelope.ok && unconfirmedPlace.envelope.error.code).toBe(
        "HIGH_VALUE_CONFIRMATION_REQUIRED",
      );

      // 4. Client B cannot steal Client A's confirmationId (403 FORBIDDEN)
      const stolenConf = await clientB.callTool("place_order", {
        confirmationId: confIdA,
        highValueConfirmed: true,
      });
      expect(stolenConf.isError).toBe(true);
      expect(!stolenConf.envelope.ok && stolenConf.envelope.error.code).toBe("FORBIDDEN");

      // 5. Client A confirms & places; Client B cannot track Client A's order (403 FORBIDDEN)
      const placedA = await clientA.callTool("place_order", {
        confirmationId: confIdA,
        highValueConfirmed: true,
      });
      expect(placedA.envelope.ok).toBe(true);
      const orderIdA = placedA.envelope.ok ? String(placedA.envelope.data.id) : "";

      const crossTrack = await clientB.callTool("track_order", { orderId: orderIdA });
      expect(crossTrack.isError).toBe(true);
      expect(!crossTrack.envelope.ok && crossTrack.envelope.error.code).toBe("FORBIDDEN");
    } finally {
      await Promise.all([clientA.disconnect(), clientB.disconnect()]);
    }
  });
});
