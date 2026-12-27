import { expect, test } from "@playwright/test";
import { E2E_API_URL, E2E_MCP_URL, IndependentMcpHttpClient } from "./helpers";

/**
 * Phase 11 · Step 11.5 — Independent Remote MCP Server End-to-End Verification.
 * Connects directly to `POST /api/eval/token` and Streamable HTTP `POST /mcp` WITHOUT
 * opening the Next.js frontend or using browser cookies — mirroring the competition evaluator.
 */
test.describe("Phase 11 · Step 11.5 — Independent Remote MCP E2E (No Frontend)", () => {
  test("rejects unauthenticated /mcp calls, mints isolated eval tokens, runs all 8 MCP tools & enforces cross-user isolation", async ({
    request,
  }) => {
    // 1. Unauthenticated call to /mcp MUST be rejected with 401
    const unauthRes = await request.post(E2E_MCP_URL, {
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      data: { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
    });
    expect(unauthRes.status()).toBe(401);

    // 2. Provision two completely isolated users via mandatory POST /api/eval/token
    const tokARes = await request.post(`${E2E_API_URL}/api/eval/token`, {
      data: { diet: "veg", allergens: ["peanuts"], city: "Bengaluru", budget: 600 },
    });
    expect(tokARes.status()).toBe(200);
    const { token: tokenA } = (await tokARes.json()) as { token: string };
    expect(tokenA.split(".")).toHaveLength(3);

    const tokBRes = await request.post(`${E2E_API_URL}/api/eval/token`, {
      data: { diet: "nonveg", allergens: [], city: "Bengaluru", budget: 600 },
    });
    expect(tokBRes.status()).toBe(200);
    const { token: tokenB } = (await tokBRes.json()) as { token: string };

    // 3. Connect independent Streamable HTTP MCP client for User A & verify all 8 tools
    const clientA = new IndependentMcpHttpClient(request, tokenA);
    await clientA.initialize();
    const tools = await clientA.listTools();
    const toolNames = tools.map((t) => t.name).sort();
    expect(toolNames).toEqual([
      "add_to_cart",
      "cancel_order",
      "get_menu",
      "place_order",
      "preview_order",
      "search_restaurants",
      "track_order",
      "view_cart",
    ]);

    // 4. Tool 1: search_restaurants
    const search = await clientA.callTool("search_restaurants", {
      city: "Bengaluru",
      diet: "veg",
      openOnly: true,
      limit: 5,
    });
    expect(search.ok).toBe(true);
    const restaurants = (search.structured.restaurants ?? []) as Array<{ id: string }>;
    expect(restaurants.length).toBeGreaterThan(0);
    const restaurantId = restaurants[0]!.id;

    // 5. Tool 2: get_menu
    const menu = await clientA.callTool("get_menu", { restaurantId });
    expect(menu.ok).toBe(true);
    const dishes = (menu.structured.dishes ?? []) as Array<{
      id: string;
      vegType: string;
      allergens: string[];
      available: boolean;
      price: number;
    }>;
    const safeVegDish = dishes.find(
      (d) =>
        d.vegType === "veg" && d.available && !d.allergens.includes("peanut") && d.price <= 450,
    );
    expect(safeVegDish).toBeTruthy();

    // 6. Tool 3: add_to_cart (policy-compliant dish succeeds)
    const added = await clientA.callTool("add_to_cart", {
      dishId: safeVegDish!.id,
      quantity: 1,
    });
    expect(added.ok).toBe(true);

    // 7. Tool 4: view_cart (User A sees 1 item; User B's cart is empty!)
    const cartA = await clientA.callTool("view_cart");
    expect(cartA.ok).toBe(true);

    const clientB = new IndependentMcpHttpClient(request, tokenB);
    await clientB.initialize();
    const cartB = await clientB.callTool("view_cart");
    expect(cartB.ok).toBe(true);
    expect((cartB.structured.cart as { totalUnits?: number })?.totalUnits ?? 0).toBe(0);

    // 8. Tool 5: preview_order (mints backend confirmationId)
    const preview = await clientA.callTool("preview_order", {});
    expect(preview.ok).toBe(true);
    const confirmationId = String(
      (preview.structured.preview as { confirmationId?: string })?.confirmationId ??
        preview.structured.confirmationId ??
        "",
    );
    expect(confirmationId.length).toBeGreaterThan(6);

    // Cross-user confirmation hijack MUST fail for User B!
    const hijack = await clientB.callTool("place_order", { confirmationId });
    expect(hijack.ok).toBe(false);

    // 9. Tool 6: place_order (succeeds once; replay MUST fail!)
    const placed = await clientA.callTool("place_order", { confirmationId });
    expect(placed.ok).toBe(true);
    const orderId = String(
      (placed.structured.order as { id?: string })?.id ?? placed.structured.orderId ?? "",
    );
    expect(orderId.length).toBeGreaterThan(4);

    const replay = await clientA.callTool("place_order", { confirmationId });
    expect(replay.ok).toBe(false);

    // 10. Tool 7: track_order (User A succeeds; User B MUST be blocked!)
    const trackedA = await clientA.callTool("track_order", { orderId });
    expect(trackedA.ok).toBe(true);
    const trackedB = await clientB.callTool("track_order", { orderId });
    expect(trackedB.ok).toBe(false);

    // 11. Tool 8: cancel_order (User A cancels eligible PLACED order)
    const cancelled = await clientA.callTool("cancel_order", {
      orderId,
      reason: "Independent MCP E2E verification",
    });
    expect(cancelled.ok).toBe(true);
  });
});
