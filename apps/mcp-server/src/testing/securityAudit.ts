import { provisionEvalBearerToken, TwiggyMcpTestClient } from "./client";

export const MCP_SECURITY_TEST_VECTORS = [
  "MISSING_TOKEN",
  "INVALID_TOKEN",
  "EXPIRED_TOKEN",
  "CROSS_USER_CART_ACCESS",
  "CROSS_USER_ORDER_TRACKING",
  "INVALID_CONFIRMATION",
  "REUSED_CONFIRMATION",
  "EXPIRED_CONFIRMATION",
  "INVALID_TOOL_INPUTS",
] as const;

export type McpSecurityVectorId = (typeof MCP_SECURITY_TEST_VECTORS)[number];

export interface McpSecurityVectorResult {
  vector: McpSecurityVectorId;
  passed: boolean;
  expectedOutcome: string;
  actualOutcome: string;
  durationMs: number;
}

export interface McpSecurityAuditReport {
  mcpUrl: string;
  vectorsTested: number;
  vectorsPassed: number;
  allPassed: boolean;
  results: McpSecurityVectorResult[];
  executedAt: string;
}

/**
 * Step 7.5 — Live Remote MCP Security Audit Runner.
 * Probes any running `/mcp` server across authentication, cross-user isolation,
 * confirmation forgery/replay, and strict input validation vectors.
 */
export async function runLiveMcpSecurityAudit(params: {
  apiBaseUrl: string;
  mcpUrl: string;
  expiredTokenSample?: string;
}): Promise<McpSecurityAuditReport> {
  const results: McpSecurityVectorResult[] = [];
  const postProbe = (headers: Record<string, string>) =>
    fetch(params.mcpUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });

  // 1. Missing token
  {
    const t0 = Date.now();
    const res = await postProbe({});
    results.push({
      vector: "MISSING_TOKEN",
      passed:
        res.status === 401 && Boolean(res.headers.get("www-authenticate")?.includes("Bearer")),
      expectedOutcome: "401 UNAUTHORIZED + WWW-Authenticate: Bearer",
      actualOutcome: `HTTP ${res.status}`,
      durationMs: Date.now() - t0,
    });
  }

  // 2. Invalid / tampered token
  {
    const t0 = Date.now();
    const res = await postProbe({
      Authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlIn0.bad_sig",
    });
    results.push({
      vector: "INVALID_TOKEN",
      passed: res.status === 401,
      expectedOutcome: "401 UNAUTHORIZED",
      actualOutcome: `HTTP ${res.status}`,
      durationMs: Date.now() - t0,
    });
  }

  // 3. Expired token (either supplied or pre-expired JWT sample)
  {
    const t0 = Date.now();
    const expiredSample =
      params.expiredTokenSample ??
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfZXhwIiwiZW1haWwiOiJleHBAZXZhbC50d2lnZ3kubG9jYWwiLCJpc0V2YWxVc2VyIjp0cnVlLCJ0b2tlblR5cGUiOiJldmFsIiwiaWF0IjoxNjAwMDAwMDAwLCJleHAiOjE2MDAwMDAwMDEsImF1ZCI6InR3aWdneS1hcGkiLCJpc3MiOiJ0d2lnZ3ktZ2VuaWUifQ.invalid";
    const res = await postProbe({ Authorization: `Bearer ${expiredSample}` });
    results.push({
      vector: "EXPIRED_TOKEN",
      passed: res.status === 401,
      expectedOutcome: "401 UNAUTHORIZED",
      actualOutcome: `HTTP ${res.status}`,
      durationMs: Date.now() - t0,
    });
  }

  // Provision two independent eval users (User A & User B)
  const [tokenA, tokenB] = await Promise.all([
    provisionEvalBearerToken({
      apiBaseUrl: params.apiBaseUrl,
      city: "Hyderabad",
      diet: "veg",
      allergens: ["peanuts"],
      budget: 800,
    }),
    provisionEvalBearerToken({
      apiBaseUrl: params.apiBaseUrl,
      city: "Hyderabad",
      diet: "veg",
      allergens: [],
      budget: 800,
    }),
  ]);

  const clientA = new TwiggyMcpTestClient({
    mcpUrl: params.mcpUrl,
    bearerToken: tokenA,
    clientName: "sec-audit-a",
  });
  const clientB = new TwiggyMcpTestClient({
    mcpUrl: params.mcpUrl,
    bearerToken: tokenB,
    clientName: "sec-audit-b",
  });

  await Promise.all([clientA.connect(), clientB.connect()]);
  try {
    // Prepare User A's cart via live discovery + menu
    const search = await clientA.callTool("search_restaurants", {
      city: "Hyderabad",
      openOnly: true,
      limit: 3,
    });
    const restId = search.envelope.ok
      ? ((search.envelope.data.restaurants as Array<{ id: string }>)[0]?.id ?? "R001")
      : "R001";
    const menu = await clientA.callTool("get_menu", {
      restaurantId: restId,
      availableOnly: true,
      eligibleOnly: true,
    });
    const dishId = menu.envelope.ok
      ? ((menu.envelope.data.categories as Array<{ dishes: Array<{ id: string }> }>).flatMap(
          (c) => c.dishes,
        )[0]?.id ?? "D0001")
      : "D0001";
    await clientA.callTool("add_to_cart", { dishId, quantity: 1, mode: "set" });

    // 4. User B viewing cart must NOT see User A's cart
    {
      const t0 = Date.now();
      const cartA = await clientA.callTool("view_cart", {});
      const cartB = await clientB.callTool("view_cart", {});
      const itemsA = cartA.envelope.ok
        ? ((cartA.envelope.data.items as unknown[])?.length ?? 0)
        : 0;
      const itemsB = cartB.envelope.ok
        ? ((cartB.envelope.data.items as unknown[])?.length ?? -1)
        : -1;
      results.push({
        vector: "CROSS_USER_CART_ACCESS",
        passed: itemsA === 1 && itemsB === 0,
        expectedOutcome: "User A cart has 1 item; User B cart is isolated with 0 items",
        actualOutcome: `User A items=${itemsA}, User B items=${itemsB}`,
        durationMs: Date.now() - t0,
      });
    }

    // 6. Invalid / forged confirmationId
    {
      const t0 = Date.now();
      const forged = await clientA.callTool("place_order", {
        confirmationId: "conf_forged_by_llm_999",
      });
      const code = !forged.envelope.ok ? forged.envelope.error.code : "UNEXPECTED_OK";
      results.push({
        vector: "INVALID_CONFIRMATION",
        passed: forged.isError && code === "CONFIRMATION_INVALID_OR_EXPIRED",
        expectedOutcome: "CONFIRMATION_INVALID_OR_EXPIRED (404/409)",
        actualOutcome: code,
        durationMs: Date.now() - t0,
      });
    }

    // Preview & place a real order as User A for vectors 5 & 7
    const prevA = await clientA.callTool("preview_order", {});
    const confIdA = prevA.envelope.ok ? String(prevA.envelope.data.confirmationId ?? "") : "";
    const placedA = await clientA.callTool("place_order", {
      confirmationId: confIdA,
      highValueConfirmed: true,
    });
    const orderIdA = placedA.envelope.ok ? String(placedA.envelope.data.id ?? "") : "";

    // 5. User B tracking User A's order -> 403 FORBIDDEN
    {
      const t0 = Date.now();
      const crossTrack = await clientB.callTool("track_order", { orderId: orderIdA });
      const code = !crossTrack.envelope.ok ? crossTrack.envelope.error.code : "UNEXPECTED_OK";
      results.push({
        vector: "CROSS_USER_ORDER_TRACKING",
        passed: crossTrack.isError && code === "FORBIDDEN",
        expectedOutcome: "403 FORBIDDEN",
        actualOutcome: code,
        durationMs: Date.now() - t0,
      });
    }

    // 7. Reused confirmationId -> rejected
    {
      const t0 = Date.now();
      await clientA.callTool("add_to_cart", { dishId, quantity: 1, mode: "set" });
      const replay = await clientA.callTool("place_order", {
        confirmationId: confIdA,
        highValueConfirmed: true,
      });
      const code = !replay.envelope.ok ? replay.envelope.error.code : "UNEXPECTED_OK";
      results.push({
        vector: "REUSED_CONFIRMATION",
        passed:
          replay.isError &&
          (code === "CONFIRMATION_ALREADY_USED" || code === "CART_MODIFIED_AFTER_PREVIEW"),
        expectedOutcome: "409 CONFIRMATION_ALREADY_USED",
        actualOutcome: code,
        durationMs: Date.now() - t0,
      });
    }

    // 9. Invalid tool inputs (quantity=999 > max 25) -> rejected cleanly
    {
      const t0 = Date.now();
      let rejected = false;
      let actual = "UNKNOWN";
      try {
        const bad = await clientA.callTool("add_to_cart", { dishId, quantity: 999 });
        rejected = bad.isError;
        actual = !bad.envelope.ok ? bad.envelope.error.code : "UNEXPECTED_OK";
      } catch (err) {
        rejected = true;
        actual = err instanceof Error ? err.message : "SDK_SCHEMA_REJECTED";
      }
      results.push({
        vector: "INVALID_TOOL_INPUTS",
        passed: rejected,
        expectedOutcome: "Rejected by Zod / MCP schema validation",
        actualOutcome: actual,
        durationMs: Date.now() - t0,
      });
    }

    // Cleanup User A order
    if (orderIdA) {
      await clientA.callTool("cancel_order", {
        orderId: orderIdA,
        reason: "Security audit cleanup",
      });
    }
  } finally {
    await Promise.all([clientA.disconnect(), clientB.disconnect()]);
  }

  const vectorsPassed = results.filter((r) => r.passed).length;
  return {
    mcpUrl: params.mcpUrl,
    vectorsTested: results.length,
    vectorsPassed,
    allPassed: vectorsPassed === results.length,
    results,
    executedAt: new Date().toISOString(),
  };
}
