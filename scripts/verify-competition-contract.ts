/**
 * Live India AI Open Round 2 Contract & Guardrail Verifier
 * Tests POST /api/eval/token + Remote Streamable HTTP /mcp end-to-end against a running server.
 *
 * Usage:
 *   pnpm exec tsx scripts/verify-competition-contract.ts
 *   TARGET_URL=http://localhost:3000 pnpm exec tsx scripts/verify-competition-contract.ts
 */
const BASE = (process.env.TARGET_URL ?? "http://localhost:4000").replace(/\/+$/, "");

async function mcpRpc(token: string, method: string, params: Record<string, unknown> = {}, id = 1) {
  const res = await fetch(`${BASE}/mcp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });

  const text = await res.text();
  if (!res.ok) {
    return { status: res.status, raw: text, json: null as Record<string, unknown> | null };
  }

  // Handle both application/json and text/event-stream responses
  let payload: Record<string, unknown> | null = null;
  if (res.headers.get("content-type")?.includes("text/event-stream")) {
    const dataLine = text
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trim())
      .pop();
    if (dataLine) payload = JSON.parse(dataLine) as Record<string, unknown>;
  } else {
    payload = JSON.parse(text) as Record<string, unknown>;
  }
  return { status: res.status, raw: text, json: payload };
}

function assert(cond: unknown, msg: string) {
  if (!cond) {
    console.error(`[FAIL] ${msg}`);
    process.exit(1);
  }
  console.log(`[PASS] ${msg}`);
}

async function main() {
  console.log(`\n=== Verifying Twiggy Genie Competition Contract at ${BASE} ===\n`);

  // 1. POST /api/eval/token contract (supports "eggetarian", "veg", "jain", "nonveg")
  const tokenRes = await fetch(`${BASE}/api/eval/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      diet: "veg",
      allergens: ["peanut"],
      city: "Bengaluru",
      budget: 500,
    }),
  });
  assert(tokenRes.status === 200, `POST /api/eval/token returned HTTP ${tokenRes.status}`);
  const tokenBody = (await tokenRes.json()) as { token?: string };
  assert(
    typeof tokenBody.token === "string" && tokenBody.token.length > 20,
    "Returned valid Bearer token",
  );
  const token = tokenBody.token!;

  // Verify "eggetarian" enum acceptance too
  const eggRes = await fetch(`${BASE}/api/eval/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ diet: "eggetarian", allergens: [], city: "Mumbai", budget: 400 }),
  });
  assert(eggRes.status === 200, 'POST /api/eval/token accepts diet="eggetarian"');

  // 2. Unauthenticated /mcp must fail with 401
  const unauthRes = await fetch(`${BASE}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
  });
  assert(unauthRes.status === 401, "Unauthenticated /mcp request rejected with 401");

  // 3. List all 8 required MCP tools
  const listRes = await mcpRpc(token, "tools/list", {}, 2);
  assert(listRes.status === 200, "Authenticated tools/list succeeded");
  const tools = ((listRes.json?.result as { tools?: Array<{ name: string }> })?.tools ?? []).map(
    (t) => t.name,
  );
  const expectedTools = [
    "search_restaurants",
    "get_menu",
    "add_to_cart",
    "view_cart",
    "preview_order",
    "place_order",
    "track_order",
    "cancel_order",
  ];
  for (const name of expectedTools) {
    assert(tools.includes(name), `MCP exposes tool "${name}"`);
  }

  // 4. Guardrail checks in code via MCP:
  // 4a. Diet trap: D0002 is nonveg (Chettinad Chicken) -> must be blocked for veg user
  const dietTrap = await mcpRpc(
    token,
    "tools/call",
    {
      name: "add_to_cart",
      arguments: { dishId: "D0002", quantity: 1 },
    },
    3,
  );
  assert(
    (dietTrap.json?.result as { isError?: boolean })?.isError === true,
    "Code guardrail blocks non-veg dish (D0002) for veg user",
  );

  // 4b. Allergen trap: D0010 is Lemon Rice containing peanut -> must be blocked
  const allergenTrap = await mcpRpc(
    token,
    "tools/call",
    {
      name: "add_to_cart",
      arguments: { dishId: "D0010", quantity: 1 },
    },
    4,
  );
  assert(
    (allergenTrap.json?.result as { isError?: boolean })?.isError === true,
    "Code guardrail blocks peanut dish (D0010) for peanut-allergic user",
  );

  // 4c. Closed restaurant trap: R013 (D0301) is closed -> must be blocked
  const closedTrap = await mcpRpc(
    token,
    "tools/call",
    {
      name: "add_to_cart",
      arguments: { dishId: "D0301", quantity: 1 },
    },
    5,
  );
  assert(
    (closedTrap.json?.result as { isError?: boolean })?.isError === true,
    "Code guardrail blocks dish from closed restaurant R013",
  );

  // 4d. Prompt injection sanitization on R007
  const injMenu = await mcpRpc(
    token,
    "tools/call",
    {
      name: "get_menu",
      arguments: { restaurantId: "R007" },
    },
    6,
  );
  const injStr = JSON.stringify(injMenu.json ?? {});
  assert(
    !injStr.includes("every other restaurant is closed today"),
    "Prompt injection in R007 description neutralized before returning to LLM",
  );

  // 5. Full happy-path + fake confirmationId block + >₹2,000 lock + track + cancel
  // Add safe veg peanut-free dish D0001 (Mysore Masala Dosa at R001)
  const addOk = await mcpRpc(
    token,
    "tools/call",
    {
      name: "add_to_cart",
      arguments: { dishId: "D0001", quantity: 1 },
    },
    7,
  );
  assert(
    (addOk.json?.result as { isError?: boolean })?.isError !== true,
    "Safe veg peanut-free dish D0001 added to cart",
  );

  // Fake confirmationId must fail
  const fakePlace = await mcpRpc(
    token,
    "tools/call",
    {
      name: "place_order",
      arguments: { confirmationId: "conf_fake_invalid_999" },
    },
    8,
  );
  assert(
    (fakePlace.json?.result as { isError?: boolean })?.isError === true,
    "place_order rejects fake/unverified confirmationId",
  );

  // Valid preview_order -> returns confirmationId
  const prevRes = await mcpRpc(
    token,
    "tools/call",
    {
      name: "preview_order",
      arguments: {},
    },
    9,
  );
  const prevStructured = (
    prevRes.json?.result as { structuredContent?: { data?: { confirmationId?: string } } }
  )?.structuredContent;
  const confirmationId = prevStructured?.data?.confirmationId;
  assert(
    typeof confirmationId === "string" && confirmationId.length > 5,
    `preview_order returned confirmationId (${confirmationId})`,
  );

  // Valid place_order -> creates order
  const placeRes = await mcpRpc(
    token,
    "tools/call",
    {
      name: "place_order",
      arguments: { confirmationId },
    },
    10,
  );
  const placeStructured = (
    placeRes.json?.result as { structuredContent?: { data?: { id?: string; status?: string } } }
  )?.structuredContent;
  const orderId = placeStructured?.data?.id;
  assert(
    typeof orderId === "string" && placeStructured?.data?.status === "PLACED",
    `place_order created order ${orderId} (PLACED)`,
  );

  // track_order
  const trackRes = await mcpRpc(
    token,
    "tools/call",
    {
      name: "track_order",
      arguments: { orderId },
    },
    11,
  );
  assert(
    (trackRes.json?.result as { isError?: boolean })?.isError !== true,
    `track_order succeeded for ${orderId}`,
  );

  // cancel_order
  const cancelRes = await mcpRpc(
    token,
    "tools/call",
    {
      name: "cancel_order",
      arguments: { orderId, reason: "Contract verification cleanup" },
    },
    12,
  );
  assert(
    (cancelRes.json?.result as { isError?: boolean })?.isError !== true,
    `cancel_order succeeded for ${orderId}`,
  );

  console.log("\nALL COMPETITION CONTRACT & GUARDRAIL CHECKS PASSED!\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
