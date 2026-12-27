import jwt from "jsonwebtoken";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { verifyConfirmationRecord } from "@twiggy/commerce";
import { ERROR_CODES } from "@twiggy/contracts";
import {
  buildStandaloneMcpApp,
  createMcpExecutionContext,
  executeMcpToolByName,
  TwiggyMcpTestClient,
  verifyMcpBearerHeader,
  type McpCommerceDependencies,
} from "@twiggy/mcp-server";
import { AppError, computeCartHash } from "@twiggy/shared";

/**
 * Phase 07 · Step 7.5 — Comprehensive Remote MCP Adversarial Security Test Suite.
 *
 * Tests all 9 mandatory Step 7.5 security vectors end-to-end against a real Fastify v5 +
 * Official MCP SDK Streamable HTTP server running on localhost TCP (`127.0.0.1:0`):
 *   1. Missing token
 *   2. Invalid / tampered / wrong-secret / alg=none / cookie-only / session-JWT token
 *   3. Expired token
 *   4. User A accessing User B's cart (including spoofed userId parameter injection)
 *   5. User A tracking (and cancelling) User B's order
 *   6. Invalid / forged confirmation ID & cross-user confirmation theft
 *   7. Reused confirmation ID (single-use replay protection)
 *   8. Expired confirmation ID (+ invalidated after cart edit)
 *   9. Invalid tool inputs across all 8 MCP tools
 */
describe("Phase 07 · Step 7.5 — Remote MCP Security Tests (All 9 Mandatory Vectors)", () => {
  const VALID_SECRET = "step-7-5-security-jwt-secret-at-least-32-chars!!";
  const WRONG_SECRET = "wrong-attacker-signing-secret-at-least-32-chars!!";

  let app: FastifyInstance;
  let mcpUrl: string;

  interface MemCart {
    version: number;
    restaurantId: string | null;
    items: Array<{ dishId: string; dishName: string; price: number; quantity: number }>;
  }
  interface MemConf {
    id: string;
    userId: string;
    restaurantId: string;
    cartVersion: number;
    cartHash: string;
    subtotal: number;
    deliveryFee: number;
    taxAmount: number;
    total: number;
    requiresHighValueConfirm: boolean;
    expiresAt: Date;
    consumedAt: Date | null;
    invalidatedAt: Date | null;
  }
  interface MemOrder {
    id: string;
    userId: string;
    confirmationId: string;
    status: "PLACED" | "ACCEPTED" | "PREPARING" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";
    total: number;
    placedAt: string;
  }

  const carts = new Map<string, MemCart>();
  const confirmations = new Map<string, MemConf>();
  const orders = new Map<string, MemOrder>();

  function signJwt(
    payload: Record<string, unknown>,
    options: {
      secret?: string;
      expiresIn?: string | number;
      issuer?: string;
      audience?: string;
    } = {},
  ): string {
    return jwt.sign(payload, options.secret ?? VALID_SECRET, {
      algorithm: "HS256",
      issuer: options.issuer ?? "twiggy-genie",
      audience: options.audience ?? "twiggy-api",
      expiresIn: options.expiresIn ?? "1h",
    });
  }

  function hydrateCart(userId: string) {
    const cur = carts.get(userId) ?? { version: 1, restaurantId: null, items: [] };
    const subtotal = cur.items.reduce((s, i) => s + i.price * i.quantity, 0);
    const deliveryFee = subtotal === 0 ? 0 : subtotal >= 499 ? 0 : 30;
    const taxAmount = subtotal === 0 ? 0 : Math.round(subtotal * 0.05);
    const total = subtotal + deliveryFee + taxAmount;
    const cartHash = computeCartHash({
      userId,
      restaurantId: cur.restaurantId ?? "EMPTY",
      cartVersion: cur.version,
      items: cur.items.map((i) => ({ dishId: i.dishId, quantity: i.quantity, unitPrice: i.price })),
      total,
    });
    return {
      id: `cart_${userId}`,
      userId,
      version: cur.version,
      cartHash,
      restaurant: cur.restaurantId
        ? {
            id: cur.restaurantId,
            name: "Spice House",
            city: "Hyderabad",
            cuisine: "South Indian",
            isOpen: true,
            estimatedMinutes: 22,
            distanceKm: 2.8,
          }
        : null,
      items: cur.items.map((i, idx) => ({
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
      itemCount: cur.items.length,
      totalUnits: cur.items.reduce((s, i) => s + i.quantity, 0),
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
      isValidForCheckout: cur.items.length > 0,
      issues: [],
      updatedAt: new Date().toISOString(),
    };
  }

  // Uses REAL verifyConfirmationRecord() from @twiggy/commerce so actual Step 6.6 verification logic is tested
  const securityDeps: McpCommerceDependencies = {
    discoverRestaurants: async () =>
      ({
        restaurants: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
      }) as never,
    getRestaurantMenu: async (restaurantId) => {
      throw new AppError(ERROR_CODES.NOT_FOUND, `Restaurant "${restaurantId}" not found`, 404);
    },
    addCartItem: async (userId, rawInput) => {
      const input = rawInput as { dishId: string; quantity: number; mode?: string };
      const cur = carts.get(userId) ?? { version: 1, restaurantId: "R001", items: [] };
      cur.restaurantId = "R001";
      const found = cur.items.find((i) => i.dishId === input.dishId);
      if (found) {
        found.quantity = input.mode === "set" ? input.quantity : found.quantity + input.quantity;
      } else {
        cur.items.push({
          dishId: input.dishId,
          dishName: "Jain Dal Tadka",
          price: 240,
          quantity: input.quantity,
        });
      }
      cur.version += 1;
      carts.set(userId, cur);
      // Invalidate any pending confirmations for this user on material cart change
      for (const c of confirmations.values()) {
        if (c.userId === userId && c.consumedAt === null && c.invalidatedAt === null) {
          c.invalidatedAt = new Date();
        }
      }
      return hydrateCart(userId) as never;
    },
    removeCartItemByDishId: async (userId, dishId) => {
      const cur = carts.get(userId) ?? { version: 1, restaurantId: null, items: [] };
      cur.items = cur.items.filter((i) => i.dishId !== dishId);
      if (cur.items.length === 0) cur.restaurantId = null;
      cur.version += 1;
      carts.set(userId, cur);
      return hydrateCart(userId) as never;
    },
    viewCart: async (userId) => hydrateCart(userId) as never,
    validateCartForCheckout: async (userId) => hydrateCart(userId) as never,
    previewOrder: async (userId) => {
      const cart = hydrateCart(userId);
      if (!cart.restaurant || cart.items.length === 0) {
        throw new AppError(ERROR_CODES.EMPTY_CART, "Cannot preview empty cart.", 422);
      }
      const id = `conf_${userId}_${cart.version}_${confirmations.size + 1}`;
      const expiresAt = new Date(Date.now() + 300_000);
      confirmations.set(id, {
        id,
        userId,
        restaurantId: cart.restaurant.id,
        cartVersion: cart.version,
        cartHash: cart.cartHash,
        subtotal: cart.pricing.subtotal,
        deliveryFee: cart.pricing.deliveryFee,
        taxAmount: cart.pricing.taxAmount,
        total: cart.pricing.total,
        requiresHighValueConfirm: cart.pricing.requiresHighValueConfirm,
        expiresAt,
        consumedAt: null,
        invalidatedAt: null,
      });
      return {
        confirmationId: id,
        expiresAt: expiresAt.toISOString(),
        expiresInSeconds: 300,
        cartVersion: cart.version,
        cartHash: cart.cartHash,
        restaurant: cart.restaurant,
        deliveryAddress: "Jubilee Hills, Hyderabad",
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
          "Order confirmation ID was not found.",
          404,
        );
      }
      const cart = hydrateCart(userId);
      // Exercise REAL Step 6.6 confirmation verifier!
      verifyConfirmationRecord({
        confirmation: conf,
        authenticatedUserId: userId,
        liveRestaurantId: cart.restaurant?.id,
        liveCartVersion: cart.version,
        liveCartHash: cart.cartHash,
        liveSubtotal: cart.pricing.subtotal,
        liveDeliveryFee: cart.pricing.deliveryFee,
        liveTaxAmount: cart.pricing.taxAmount,
        liveTotal: cart.pricing.total,
        highValueConfirmed: Boolean(input.highValueConfirmed),
        now: new Date(),
      });

      conf.consumedAt = new Date();
      const orderId = `ord_${userId}_${orders.size + 1}`;
      const placedAt = new Date().toISOString();
      orders.set(orderId, {
        id: orderId,
        userId,
        confirmationId: conf.id,
        status: "PLACED",
        total: conf.total,
        placedAt,
      });
      carts.set(userId, { version: cart.version + 1, restaurantId: null, items: [] });
      return {
        id: orderId,
        userId,
        confirmationId: conf.id,
        status: "PLACED",
        isCancellable: true,
        restaurant: { id: "R001", name: "Spice House", city: "Hyderabad" },
        subtotal: conf.subtotal,
        deliveryFee: conf.deliveryFee,
        taxAmount: conf.taxAmount,
        total: conf.total,
        estimatedMinutes: 22,
        deliveryAddress: "Jubilee Hills, Hyderabad",
        placedAt,
        cancelledAt: null,
        cancelReason: null,
        items: [],
        statusEvents: [
          { id: "ev1", status: "PLACED", timestamp: placedAt, source: "checkout", note: "Placed" },
        ],
      } as never;
    },
    getOrderById: async (userId, orderId) => {
      const ord = orders.get(orderId);
      if (!ord) throw new AppError(ERROR_CODES.NOT_FOUND, `Order "${orderId}" was not found`, 404);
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
        isCancellable: true,
        restaurant: { id: "R001", name: "Spice House", city: "Hyderabad" },
        subtotal: ord.total,
        deliveryFee: 0,
        taxAmount: 0,
        total: ord.total,
        estimatedMinutes: 22,
        deliveryAddress: "Jubilee Hills, Hyderabad",
        placedAt: ord.placedAt,
        cancelledAt: null,
        cancelReason: null,
        items: [],
        statusEvents: [
          {
            id: "ev1",
            status: "PLACED",
            timestamp: ord.placedAt,
            source: "checkout",
            note: "Placed",
          },
        ],
      } as never;
    },
    cancelOrder: async (userId, orderId) => {
      const ord = orders.get(orderId);
      if (!ord) throw new AppError(ERROR_CODES.NOT_FOUND, `Order "${orderId}" was not found`, 404);
      if (ord.userId !== userId) {
        throw new AppError(ERROR_CODES.FORBIDDEN, "Cannot cancel another user's order", 403);
      }
      ord.status = "CANCELLED";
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
        estimatedMinutes: 22,
        deliveryAddress: "Jubilee Hills, Hyderabad",
        placedAt: ord.placedAt,
        cancelledAt: new Date().toISOString(),
        cancelReason: "Cancelled",
        items: [],
        statusEvents: [],
      } as never;
    },
  };

  async function rawMcpPost(headers: Record<string, string>) {
    return fetch(mcpUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
  }

  beforeAll(async () => {
    app = await buildStandaloneMcpApp({
      disableLogger: true,
      enableJsonResponse: true,
      authenticateRequest: async (header) => verifyMcpBearerHeader(header, VALID_SECRET),
      commerceDeps: securityDeps,
    });
    const addr = await app.listen({ port: 0, host: "127.0.0.1" });
    mcpUrl = `${addr}/mcp`;
  });

  afterAll(async () => {
    await app.close();
  });

  // ── Vectors 1, 2 & 3: Token Authentication Security ────────────────────────
  describe("Vectors 1–3: Missing, Invalid & Expired Token Rejection", () => {
    it("Vector 1 — Missing token returns 401 UNAUTHORIZED with RFC 6750 WWW-Authenticate header", async () => {
      const res = await rawMcpPost({});
      expect(res.status).toBe(401);
      expect(res.headers.get("www-authenticate")).toContain("Bearer");
      const body = (await res.json()) as { error: { code: string } };
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("Vector 2 — Invalid tokens (malformed, tampered, wrong secret, alg=none, wrong scheme, cookie-only, session JWT) all return 401", async () => {
      const wrongSecretJwt = signJwt(
        { sub: "u_bad", email: "bad@twiggy.local", isEvalUser: true, tokenType: "eval" },
        { secret: WRONG_SECRET },
      );
      const validJwt = signJwt({
        sub: "u_good",
        email: "good@twiggy.local",
        isEvalUser: true,
        tokenType: "eval",
      });
      const tamperedJwt = `${validJwt.slice(0, -4)}AAAA`;
      const algNoneJwt = `${Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url")}.${Buffer.from(JSON.stringify({ sub: "u_admin", email: "a@b.c", isEvalUser: true, tokenType: "eval" })).toString("base64url")}.`;
      const sessionCookieJwt = signJwt({
        sub: "u_web",
        email: "web@twiggy.local",
        isEvalUser: false,
        tokenType: "session",
      });
      const wrongAudienceJwt = signJwt(
        { sub: "u_aud", email: "aud@twiggy.local", isEvalUser: true, tokenType: "eval" },
        { audience: "other-service" },
      );

      const badHeaders: Array<Record<string, string>> = [
        { Authorization: "Bearer " },
        { Authorization: "Basic dXNlcjpwYXNz" },
        { Authorization: "Bearer not-a-jwt-at-all" },
        { Authorization: "Bearer token-one token-two" },
        { Authorization: `Bearer ${wrongSecretJwt}` },
        { Authorization: `Bearer ${tamperedJwt}` },
        { Authorization: `Bearer ${algNoneJwt}` },
        { Authorization: `Bearer ${sessionCookieJwt}` },
        { Authorization: `Bearer ${wrongAudienceJwt}` },
        { Cookie: "twiggy_session=stolen_browser_cookie" },
      ];

      for (const headers of badHeaders) {
        const res = await rawMcpPost(headers);
        expect(res.status, `Expected 401 for headers ${JSON.stringify(headers)}`).toBe(401);
        expect(res.headers.get("www-authenticate")).toContain("Bearer");
      }
    });

    it("Vector 3 — Expired token returns 401 UNAUTHORIZED with TOKEN_EXPIRED detail", async () => {
      const expiredJwt = signJwt(
        { sub: "u_expired", email: "exp@eval.twiggy.local", isEvalUser: true, tokenType: "eval" },
        { expiresIn: -60 },
      );
      const res = await rawMcpPost({ Authorization: `Bearer ${expiredJwt}` });
      expect(res.status).toBe(401);
      const body = (await res.json()) as {
        error: { code: string; message: string; details?: { reason?: string } };
      };
      expect(body.error.code).toBe("UNAUTHORIZED");
      expect(body.error.message).toMatch(/expired/i);
      expect(body.error.details?.reason).toBe("TOKEN_EXPIRED");
    });
  });

  // ── Vectors 4 & 5: Cross-User Cart & Order Isolation ───────────────────────
  describe("Vectors 4–5: Cross-User Cart & Order Isolation (User A vs User B)", () => {
    it("Vector 4 — User A cannot view or tamper with User B's cart (even by injecting userId in tool args)", async () => {
      const tokenA = signJwt({
        sub: "user_sec_A",
        email: "a@eval.twiggy.local",
        isEvalUser: true,
        tokenType: "eval",
      });
      const tokenB = signJwt({
        sub: "user_sec_B",
        email: "b@eval.twiggy.local",
        isEvalUser: true,
        tokenType: "eval",
      });

      const clientA = new TwiggyMcpTestClient({
        mcpUrl,
        bearerToken: tokenA,
        clientName: "sec-user-a",
      });
      const clientB = new TwiggyMcpTestClient({
        mcpUrl,
        bearerToken: tokenB,
        clientName: "sec-user-b",
      });
      await Promise.all([clientA.connect(), clientB.connect()]);

      try {
        // User B adds an item to User B's cart
        await clientB.callTool("add_to_cart", { dishId: "D0001", quantity: 2, mode: "set" });
        const cartB = await clientB.callTool("view_cart", {});
        expect(cartB.envelope.ok && (cartB.envelope.data.items as unknown[]).length).toBe(1);
        expect(cartB.envelope.ok && cartB.envelope.data.userId).toBe("user_sec_B");

        // User A calls view_cart (even attempting spoofed { userId: "user_sec_B" }) -> sees ONLY User A's empty cart!
        const cartA = await clientA.callTool("view_cart", { userId: "user_sec_B" });
        expect(cartA.envelope.ok).toBe(true);
        expect(cartA.envelope.ok && cartA.envelope.data.userId).toBe("user_sec_A");
        expect(cartA.envelope.ok && (cartA.envelope.data.items as unknown[]).length).toBe(0);
      } finally {
        await Promise.all([clientA.disconnect(), clientB.disconnect()]);
      }
    });

    it("Vector 5 — User A tracking or cancelling User B's order is hard-blocked with 403 FORBIDDEN", async () => {
      const tokenA = signJwt({
        sub: "user_ord_A",
        email: "oa@eval.twiggy.local",
        isEvalUser: true,
        tokenType: "eval",
      });
      const tokenB = signJwt({
        sub: "user_ord_B",
        email: "ob@eval.twiggy.local",
        isEvalUser: true,
        tokenType: "eval",
      });

      const clientA = new TwiggyMcpTestClient({ mcpUrl, bearerToken: tokenA });
      const clientB = new TwiggyMcpTestClient({ mcpUrl, bearerToken: tokenB });
      await Promise.all([clientA.connect(), clientB.connect()]);

      try {
        await clientB.callTool("add_to_cart", { dishId: "D0001", quantity: 1, mode: "set" });
        const prevB = await clientB.callTool("preview_order", {});
        const confB = prevB.envelope.ok ? String(prevB.envelope.data.confirmationId) : "";
        const placedB = await clientB.callTool("place_order", { confirmationId: confB });
        const orderIdB = placedB.envelope.ok ? String(placedB.envelope.data.id) : "";
        expect(orderIdB).toBeTruthy();

        // User A tries to track User B's order -> 403 FORBIDDEN
        const crossTrack = await clientA.callTool("track_order", { orderId: orderIdB });
        expect(crossTrack.isError).toBe(true);
        expect(!crossTrack.envelope.ok && crossTrack.envelope.error.code).toBe("FORBIDDEN");
        expect(!crossTrack.envelope.ok && crossTrack.envelope.error.statusCode).toBe(403);

        // User A tries to cancel User B's order -> 403 FORBIDDEN
        const crossCancel = await clientA.callTool("cancel_order", {
          orderId: orderIdB,
          reason: "Malicious cancel",
        });
        expect(crossCancel.isError).toBe(true);
        expect(!crossCancel.envelope.ok && crossCancel.envelope.error.code).toBe("FORBIDDEN");
      } finally {
        await Promise.all([clientA.disconnect(), clientB.disconnect()]);
      }
    });
  });

  // ── Vectors 6, 7 & 8: Confirmation Security (Invalid, Reused, Expired) ─────
  describe("Vectors 6–8: Invalid, Reused & Expired Confirmation Protection", () => {
    it("Vector 6 — Invalid/forged confirmationId (404) & cross-user confirmation theft (403) are rejected", async () => {
      const tokenA = signJwt({
        sub: "user_conf_A",
        email: "ca@eval.twiggy.local",
        isEvalUser: true,
        tokenType: "eval",
      });
      const tokenB = signJwt({
        sub: "user_conf_B",
        email: "cb@eval.twiggy.local",
        isEvalUser: true,
        tokenType: "eval",
      });

      const clientA = new TwiggyMcpTestClient({ mcpUrl, bearerToken: tokenA });
      const clientB = new TwiggyMcpTestClient({ mcpUrl, bearerToken: tokenB });
      await Promise.all([clientA.connect(), clientB.connect()]);

      try {
        await clientA.callTool("add_to_cart", { dishId: "D0001", quantity: 1, mode: "set" });

        // Forged confirmation ID invented by an LLM
        const forged = await clientA.callTool("place_order", {
          confirmationId: "llm_invented_ok_123",
        });
        expect(forged.isError).toBe(true);
        expect(!forged.envelope.ok && forged.envelope.error.code).toBe(
          "CONFIRMATION_INVALID_OR_EXPIRED",
        );

        // User B previews; User A attempts to steal User B's confirmationId
        await clientB.callTool("add_to_cart", { dishId: "D0001", quantity: 1, mode: "set" });
        const prevB = await clientB.callTool("preview_order", {});
        const confB = prevB.envelope.ok ? String(prevB.envelope.data.confirmationId) : "";

        const theft = await clientA.callTool("place_order", { confirmationId: confB });
        expect(theft.isError).toBe(true);
        expect(!theft.envelope.ok && theft.envelope.error.code).toBe("FORBIDDEN");
      } finally {
        await Promise.all([clientA.disconnect(), clientB.disconnect()]);
      }
    });

    it("Vector 7 — Reused confirmationId is blocked with 409 CONFIRMATION_ALREADY_USED", async () => {
      const token = signJwt({
        sub: "user_replay",
        email: "rep@eval.twiggy.local",
        isEvalUser: true,
        tokenType: "eval",
      });
      const client = new TwiggyMcpTestClient({ mcpUrl, bearerToken: token });
      await client.connect();

      try {
        await client.callTool("add_to_cart", { dishId: "D0001", quantity: 1, mode: "set" });
        const prev = await client.callTool("preview_order", {});
        const confId = prev.envelope.ok ? String(prev.envelope.data.confirmationId) : "";

        // 1st placement succeeds
        const first = await client.callTool("place_order", { confirmationId: confId });
        expect(first.isError).toBe(false);
        expect(first.envelope.ok).toBe(true);

        // 2nd placement replaying exact same confirmationId MUST fail with CONFIRMATION_ALREADY_USED
        const replay = await client.callTool("place_order", { confirmationId: confId });
        expect(replay.isError).toBe(true);
        expect(!replay.envelope.ok && replay.envelope.error.code).toBe("CONFIRMATION_ALREADY_USED");
        expect(!replay.envelope.ok && replay.envelope.error.statusCode).toBe(409);
      } finally {
        await client.disconnect();
      }
    });

    it("Vector 8 — Expired confirmationId (409 EXPIRED) & cart-modified confirmation (409 CART_MODIFIED) are blocked", async () => {
      const token = signJwt({
        sub: "user_expiry",
        email: "ex@eval.twiggy.local",
        isEvalUser: true,
        tokenType: "eval",
      });
      const client = new TwiggyMcpTestClient({ mcpUrl, bearerToken: token });
      await client.connect();

      try {
        await client.callTool("add_to_cart", { dishId: "D0001", quantity: 1, mode: "set" });
        const prev = await client.callTool("preview_order", {});
        const confId = prev.envelope.ok ? String(prev.envelope.data.confirmationId) : "";

        // Simulate TTL expiration (expiresAt moved into the past)
        const stored = confirmations.get(confId)!;
        stored.expiresAt = new Date(Date.now() - 5_000);

        const expiredPlace = await client.callTool("place_order", { confirmationId: confId });
        expect(expiredPlace.isError).toBe(true);
        expect(!expiredPlace.envelope.ok && expiredPlace.envelope.error.code).toBe(
          "CONFIRMATION_INVALID_OR_EXPIRED",
        );
        expect(!expiredPlace.envelope.ok && expiredPlace.envelope.error.statusCode).toBe(409);

        // Fresh preview, then mutate cart -> old confirmation is invalidated (CART_MODIFIED_AFTER_PREVIEW)
        const prev2 = await client.callTool("preview_order", {});
        const confId2 = prev2.envelope.ok ? String(prev2.envelope.data.confirmationId) : "";
        await client.callTool("add_to_cart", { dishId: "D0001", quantity: 2, mode: "set" });

        const stalePlace = await client.callTool("place_order", { confirmationId: confId2 });
        expect(stalePlace.isError).toBe(true);
        expect(!stalePlace.envelope.ok && stalePlace.envelope.error.code).toBe(
          "CART_MODIFIED_AFTER_PREVIEW",
        );
      } finally {
        await client.disconnect();
      }
    });
  });

  // ── Vector 9: Invalid Tool Inputs Across All 8 MCP Tools ───────────────────
  describe("Vector 9: Invalid Tool Inputs Rejected Cleanly Across All 8 Tools", () => {
    it("rejects malformed/out-of-range inputs with structured VALIDATION_ERROR without invoking commerce services", async () => {
      const ctx = createMcpExecutionContext(
        {
          userId: "user_bad_in",
          email: "in@eval.twiggy.local",
          isEvalUser: true,
          tokenType: "eval",
        },
        "corr_invalid_inputs",
      );

      const invalidCases: Array<{
        tool: Parameters<typeof executeMcpToolByName>[0];
        args: Record<string, unknown>;
      }> = [
        { tool: "search_restaurants", args: { city: "Atlantis", maxBudget: -500, minRating: 9 } },
        { tool: "get_menu", args: { restaurantId: "   ", maxPrice: -10 } },
        { tool: "add_to_cart", args: { dishId: "D0001", quantity: -3 } },
        { tool: "add_to_cart", args: { dishId: "D0001", quantity: 999 } },
        { tool: "add_to_cart", args: { dishId: "", quantity: 1 } },
        { tool: "view_cart", args: { requestedBudget: -100 } },
        { tool: "preview_order", args: { requestedBudget: 0 } },
        { tool: "place_order", args: { confirmationId: "   " } },
        { tool: "track_order", args: { orderId: "" } },
        { tool: "cancel_order", args: { orderId: "ord_1", reason: "x" } },
      ];

      for (const tc of invalidCases) {
        const res = await executeMcpToolByName(tc.tool, tc.args, ctx, securityDeps);
        expect(res.isError, `Expected validation error for ${tc.tool}`).toBe(true);
        expect(res.structuredContent.ok).toBe(false);
        if (!res.structuredContent.ok) {
          expect(res.structuredContent.error.code).toBe("VALIDATION_ERROR");
          expect(res.structuredContent.error.statusCode).toBe(400);
        }
      }
    });
  });
});
