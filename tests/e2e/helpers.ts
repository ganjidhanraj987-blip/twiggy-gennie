import type { APIRequestContext, Page, Route } from "@playwright/test";

export const E2E_API_URL = process.env.E2E_API_URL ?? "http://localhost:4000";
export const E2E_MCP_URL = process.env.E2E_MCP_URL ?? `${E2E_API_URL}/mcp`;
export const E2E_MOCK_API = process.env.E2E_MOCK_API === "1";

export function makeUniqueTestAccount() {
  const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  return {
    name: "Aarav E2E Tester",
    email: `e2e_${stamp}@twiggy.test`,
    phone: "+91 98765 43210",
    password: "TwiggyE2E!2026",
    addressLine1: "Flat 402, Green Park Residency, Indiranagar",
    postalCode: "560038",
    city: "Bengaluru" as const,
  };
}

/**
 * Parses either JSON or `text/event-stream` JSON-RPC responses returned by Streamable HTTP `/mcp`.
 */
export async function parseMcpHttpResponse(res: {
  headers: () => Record<string, string>;
  text: () => Promise<string>;
}): Promise<Record<string, unknown>> {
  const headers = res.headers();
  const contentType = headers["content-type"] ?? "";
  const raw = await res.text();

  if (contentType.includes("text/event-stream")) {
    const dataLines = raw
      .split(/\r?\n/)
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice("data:".length).trim())
      .filter(Boolean);
    const last = dataLines[dataLines.length - 1];
    return last ? (JSON.parse(last) as Record<string, unknown>) : {};
  }
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

/**
 * Standalone Streamable HTTP MCP Client for Playwright `APIRequestContext`.
 * Connects strictly via Bearer token without ever loading the Genie frontend.
 */
export class IndependentMcpHttpClient {
  private sessionId: string | null = null;
  private rpcId = 1;

  constructor(
    private readonly request: APIRequestContext,
    private readonly token: string,
    private readonly mcpUrl = E2E_MCP_URL,
  ) {}

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${this.token}`,
    };
    if (this.sessionId) {
      headers["mcp-session-id"] = this.sessionId;
    }
    return headers;
  }

  public async initialize(): Promise<Record<string, unknown>> {
    const res = await this.request.post(this.mcpUrl, {
      headers: this.buildHeaders(),
      data: {
        jsonrpc: "2.0",
        id: this.rpcId++,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "twiggy-playwright-mcp-e2e", version: "1.0.0" },
        },
      },
    });
    const sid = res.headers()["mcp-session-id"];
    if (sid) this.sessionId = sid;
    return parseMcpHttpResponse(res);
  }

  public async listTools(): Promise<Array<{ name: string; description?: string }>> {
    const res = await this.request.post(this.mcpUrl, {
      headers: this.buildHeaders(),
      data: {
        jsonrpc: "2.0",
        id: this.rpcId++,
        method: "tools/list",
        params: {},
      },
    });
    const body = await parseMcpHttpResponse(res);
    const result = (body.result ?? {}) as { tools?: Array<{ name: string; description?: string }> };
    return result.tools ?? [];
  }

  public async callTool(
    name: string,
    args: Record<string, unknown> = {},
  ): Promise<{
    httpStatus: number;
    ok: boolean;
    isError: boolean;
    structured: Record<string, unknown>;
    errorCode: string | null;
  }> {
    const res = await this.request.post(this.mcpUrl, {
      headers: this.buildHeaders(),
      data: {
        jsonrpc: "2.0",
        id: this.rpcId++,
        method: "tools/call",
        params: { name, arguments: args },
      },
    });
    const body = await parseMcpHttpResponse(res);
    const result = (body.result ?? {}) as {
      isError?: boolean;
      structuredContent?: Record<string, unknown>;
      content?: Array<{ type: string; text?: string }>;
    };
    let structured = result.structuredContent ?? {};
    if (Object.keys(structured).length === 0 && result.content?.[0]?.text) {
      try {
        structured = JSON.parse(result.content[0].text) as Record<string, unknown>;
      } catch {
        structured = { text: result.content[0].text };
      }
    }
    const errObj = structured.error as { code?: string } | undefined;
    const isError = Boolean(result.isError) || structured.ok === false || Boolean(body.error);
    return {
      httpStatus: res.status(),
      ok: res.ok() && !isError,
      isError,
      structured,
      errorCode: errObj?.code ?? null,
    };
  }
}

/**
 * Optional deterministic stateful API mock (`E2E_MOCK_API=1`) allowing full 10-step Playwright
 * consumer browser journeys to run hermetically in CI without a live PostgreSQL instance.
 */
export async function attachOptionalConsumerApiMock(page: Page): Promise<void> {
  if (!E2E_MOCK_API) return;

  let authenticated = false;
  let profileComplete = false;
  let userName = "Aarav E2E Tester";
  let userEmail = "e2e@twiggy.test";
  let cartQty = 0;
  let cartVersion = 1;
  let activeConfirmationId: string | null = null;
  let placedOrder: Record<string, unknown> | null = null;

  const fulfillJson = (route: Route, status: number, body: unknown) =>
    route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });

  const makeCart = () => {
    const subtotal = cartQty * 180;
    const deliveryFee = subtotal === 0 ? 0 : subtotal >= 499 ? 0 : 30;
    const taxAmount = Math.round(subtotal * 0.05);
    const total = subtotal + deliveryFee + taxAmount;
    return {
      id: "cart_e2e_1",
      userId: "u_e2e_1",
      version: cartVersion,
      cartHash: "a".repeat(64),
      restaurant:
        cartQty > 0
          ? {
              id: "R001",
              name: "Chaat Hub 1",
              city: "Bengaluru",
              cuisine: "South Indian",
              isOpen: true,
              estimatedMinutes: 24,
              distanceKm: 2.5,
            }
          : null,
      items:
        cartQty > 0
          ? [
              {
                id: "ci_e2e_1",
                dishId: "D0001",
                dishName: "Mysore Masala Dosa",
                vegType: "veg",
                jainFriendly: false,
                allergens: [],
                allergenNotice: "No listed allergens in dataset",
                unitPrice: 180,
                quantity: cartQty,
                lineTotal: subtotal,
                prepMinutes: 10,
                available: true,
              },
            ]
          : [],
      itemCount: cartQty > 0 ? 1 : 0,
      totalUnits: cartQty,
      pricing: {
        currency: "INR",
        subtotal,
        deliveryFee,
        freeDeliveryApplied: subtotal >= 499,
        freeDeliveryThreshold: 499,
        taxRatePercent: 5,
        taxAmount,
        total,
        requiresHighValueConfirm: total > 2000,
      },
      isValidForCheckout: cartQty > 0,
      issues: [],
      updatedAt: new Date().toISOString(),
    };
  };

  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const method = req.method();

    if (p === "/api/auth/signup" && method === "POST") {
      const body = req.postDataJSON() as { name: string; email: string };
      authenticated = true;
      userName = body.name;
      userEmail = body.email;
      await page
        .context()
        .addCookies([
          { name: "twiggy_session", value: "e2e_mock_cookie", url: "http://localhost:3000" },
        ]);
      return fulfillJson(route, 201, {
        user: { id: "u_e2e_1", name: userName, email: userEmail, phone: "+91 98765 43210" },
        profileComplete: false,
        token: "mock_token",
      });
    }

    if (p === "/api/auth/me") {
      if (!authenticated)
        return fulfillJson(route, 401, {
          error: { code: "UNAUTHORIZED", message: "Not logged in" },
        });
      return fulfillJson(route, 200, {
        user: { id: "u_e2e_1", name: userName, email: userEmail, phone: "+91 98765 43210" },
        profileComplete,
      });
    }

    if (p === "/api/profile/onboarding" && method === "POST") {
      profileComplete = true;
      return fulfillJson(route, 200, {
        profile: {
          userId: "u_e2e_1",
          diet: "veg",
          allergens: ["peanut"],
          city: "Bengaluru",
          defaultBudget: 500,
        },
        profileComplete: true,
      });
    }

    if (p === "/api/profile" && method === "GET") {
      return fulfillJson(route, 200, {
        userId: "u_e2e_1",
        diet: "veg",
        allergens: ["peanut"],
        city: "Bengaluru",
        defaultBudget: 500,
      });
    }

    if (p === "/api/addresses" && method === "GET") {
      return fulfillJson(route, 200, {
        addresses: [
          {
            id: "addr_e2e_1",
            label: "Home",
            line1: "Flat 402, Green Park Residency, Indiranagar",
            line2: null,
            city: "Bengaluru",
            postalCode: "560038",
            isDefault: true,
          },
        ],
      });
    }

    if (
      (p === "/api/restaurants/contextual" || p === "/api/genie/contextual") &&
      method === "GET"
    ) {
      return fulfillJson(route, 200, {
        city: "Bengaluru",
        weather: "rainy",
        weatherLabel: "Rainy & Monsoon",
        timeOfDay: "evening_snack",
        timeOfDayLabel: "Evening Cravings",
        headline: "Evening Cravings Picks for Rainy & Monsoon in Bengaluru",
        subheadline: "Hot & comforting for rainy weather — filtered strictly for your veg profile.",
        recommendedCuisines: ["Street Food", "Biryani", "Chinese", "North Indian"],
        policyGuardrailsApplied: {
          diet: "veg",
          excludedAllergens: ["peanut"],
          maxBudget: 300,
          openOnly: true,
        },
        suggestions: [
          {
            dishId: "D0001",
            dishName: "Pav Bhaji",
            restaurantId: "R001",
            restaurantName: "Chaat Hub 1",
            city: "Bengaluru",
            cuisine: "Street Food",
            price: 155,
            rating: 4.7,
            estimatedMinutes: 22,
            vegType: "veg",
            jainFriendly: false,
            spiceLevel: 3,
            allergens: [],
            allergenNotice: "No listed allergens in dataset",
            contextScore: 94,
            contextReason: "Hot & comforting for rainy weather · Crisp evening snack",
            geniePrompt: "Order Pav Bhaji from Chaat Hub 1 under ₹250",
          },
        ],
        generatedAt: new Date().toISOString(),
      });
    }

    if (p === "/api/admin/overview" && method === "GET") {
      return fulfillJson(route, 200, {
        kpis: {
          totalRestaurants: 120,
          openRestaurants: 111,
          closedRestaurants: 9,
          totalDishes: 3000,
          availableDishes: 2850,
          totalUsers: 48,
          totalOrders: 24,
          totalRevenueInr: 14820,
          ongoingOrders: 3,
          completedOrders: 18,
          cancelledOrders: 3,
          imageAssetsCount: 41,
        },
        performanceRates: { completedPercent: 75, ongoingPercent: 13, cancelledPercent: 12 },
        cityBreakdown: [{ city: "Bengaluru", restaurants: 20, openRestaurants: 19 }],
        recentOrders: [],
        auditEvents: [
          {
            id: "adm_e2e_1",
            actorId: "system",
            action: "CATALOG_BASELINE_VERIFIED",
            targetType: "system",
            targetId: "twiggy_v1",
            detail: "120 restaurants, 3,000 dishes & 41 image assets verified.",
            timestamp: new Date().toISOString(),
          },
        ],
        generatedAt: new Date().toISOString(),
      });
    }

    if (p === "/api/restaurants" && method === "GET") {
      return fulfillJson(route, 200, {
        restaurants: [
          {
            id: "R001",
            name: "Chaat Hub 1",
            city: "Bengaluru",
            cuisine: "South Indian",
            rating: 4.7,
            priceBand: 2,
            isOpen: true,
            openHours: "10:00-23:00",
            estimatedMinutes: 24,
            distanceKm: 2.5,
            description: "South Indian favourites in Bengaluru, cooked fresh.",
            hasUntrustedInjectionFlag: false,
            minEligiblePrice: 180,
            matchingDishes: [{ id: "D0001", name: "Mysore Masala Dosa", price: 180 }],
          },
        ],
        pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
      });
    }

    if (p === "/api/restaurants/R001/menu" && method === "GET") {
      const dosa = {
        id: "D0001",
        name: "Mysore Masala Dosa",
        price: 180,
        vegType: "veg",
        jainFriendly: false,
        spiceLevel: 3,
        allergens: [],
        allergenNotice: "No listed allergens in dataset",
        prepMinutes: 10,
        rating: 4.5,
        available: true,
        isEligibleForUser: true,
      };
      return fulfillJson(route, 200, {
        restaurant: {
          id: "R001",
          name: "Chaat Hub 1",
          city: "Bengaluru",
          cuisine: "South Indian",
          rating: 4.7,
          priceBand: 2,
          isOpen: true,
          estimatedMinutes: 24,
        },
        summary: { totalDishes: 1 },
        categories: [{ name: "Tiffins & Dosas", dishes: [dosa] }],
        dishes: [dosa],
        etaModel: {
          speedKmh: 24,
          formula: "ETA = prep + travel",
          originLat: 12.97,
          originLng: 77.59,
        },
      });
    }

    if (p === "/api/cart" || p === "/api/cart/validate") {
      return fulfillJson(route, 200, makeCart());
    }

    if (p === "/api/cart/items" && method === "POST") {
      cartQty += 1;
      cartVersion += 1;
      return fulfillJson(route, 200, makeCart());
    }

    if (p.startsWith("/api/cart/items/") && method === "PATCH") {
      const body = req.postDataJSON() as { quantity: number };
      cartQty = Math.max(0, body.quantity);
      cartVersion += 1;
      return fulfillJson(route, 200, makeCart());
    }

    if (p === "/api/orders/preview" && method === "POST") {
      const cv = makeCart();
      activeConfirmationId = "conf_e2e_115";
      return fulfillJson(route, 201, {
        confirmationId: activeConfirmationId,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        expiresInSeconds: 300,
        cartVersion: cv.version,
        cartHash: cv.cartHash,
        restaurant: cv.restaurant,
        deliveryAddress: "Flat 402, Green Park Residency, Indiranagar, Bengaluru",
        items: cv.items,
        pricing: cv.pricing,
        requiresHighValueConfirm: cv.pricing.total > 2000,
        warnings: [],
      });
    }

    if (p === "/api/orders" && method === "POST") {
      const cv = makeCart();
      placedOrder = {
        id: "ord_e2e_115",
        userId: "u_e2e_1",
        confirmationId: activeConfirmationId ?? "conf_e2e_115",
        status: "PLACED",
        isCancellable: true,
        restaurant: { id: "R001", name: "Chaat Hub 1", city: "Bengaluru" },
        subtotal: cv.pricing.subtotal,
        deliveryFee: cv.pricing.deliveryFee,
        taxAmount: cv.pricing.taxAmount,
        total: cv.pricing.total,
        estimatedMinutes: 24,
        deliveryAddress: "Flat 402, Green Park Residency, Indiranagar, Bengaluru",
        placedAt: new Date().toISOString(),
        cancelledAt: null,
        cancelReason: null,
        items: cv.items.map((it) => ({
          id: `oi_${it.id}`,
          dishId: it.dishId,
          dishName: it.dishName,
          unitPrice: it.unitPrice,
          quantity: it.quantity,
          lineTotal: it.lineTotal,
        })),
        statusEvents: [
          {
            id: "ev_1",
            status: "PLACED",
            timestamp: new Date().toISOString(),
            source: "checkout",
            note: "Order placed",
          },
        ],
      };
      cartQty = 0;
      return fulfillJson(route, 201, placedOrder);
    }

    if (p === "/api/orders" && method === "GET") {
      return fulfillJson(route, 200, {
        orders: placedOrder ? [placedOrder] : [],
        pagination: { total: placedOrder ? 1 : 0 },
      });
    }

    if (p === "/api/orders/ord_e2e_115/lifecycle" && method === "GET") {
      const ord = placedOrder as Record<string, unknown>;
      return fulfillJson(route, 200, {
        order: ord,
        lifecycle: {
          orderId: "ord_e2e_115",
          currentStatus: ord.status,
          progressPercent: ord.status === "CANCELLED" ? 0 : 15,
          isTerminal: ord.status === "CANCELLED",
          isCancellable: ord.status === "PLACED",
          nextStatus: ord.status === "PLACED" ? "ACCEPTED" : null,
          nextTransitionInSeconds: ord.status === "PLACED" ? 15 : null,
        },
      });
    }

    if (p === "/api/orders/ord_e2e_115/cancel" && method === "POST") {
      if (placedOrder) {
        placedOrder.status = "CANCELLED";
        placedOrder.isCancellable = false;
        (placedOrder.statusEvents as Array<Record<string, unknown>>).push({
          id: "ev_cancel",
          status: "CANCELLED",
          timestamp: new Date().toISOString(),
          source: "user",
          note: "Cancelled from E2E test",
        });
      }
      return fulfillJson(route, 200, placedOrder);
    }

    if (p.includes("/stream")) {
      return route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: 'event: connected\ndata: {"scope":"order"}\n\n',
      });
    }

    return fulfillJson(route, 200, { conversations: [], count: 0, suggestions: [], ready: false });
  });
}
