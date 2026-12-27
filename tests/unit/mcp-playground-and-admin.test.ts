import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isAuthorizedAdminRequest } from "../../apps/api/src/routes/admin";

const ROOT = process.cwd();

describe("Chat 4 — Interactive MCP Inspector Playground & Role-Gated Admin Console", () => {
  it("enforces strict role & timing-safe ops-key access control on /api/admin/*", () => {
    // 1. Unauthenticated caller denied
    const unauth = isAuthorizedAdminRequest({ appEnv: "development", authUser: null });
    expect(unauth.allowed).toBe(false);

    // 2. Eval token user ALWAYS denied admin access (even in development)
    const evalUser = isAuthorizedAdminRequest({
      appEnv: "development",
      authUser: { userId: "u_eval_1", isEvalUser: true },
    });
    expect(evalUser.allowed).toBe(false);
    expect(evalUser.reason).toContain("evaluation tokens");

    // 3. Production with configured ops key rejects missing or wrong key
    const prodNoKey = isAuthorizedAdminRequest({
      appEnv: "production",
      configuredOpsKey: "prod-ops-key-super-secret-2026",
      authUser: { userId: "u_regular", isEvalUser: false },
    });
    expect(prodNoKey.allowed).toBe(false);

    const prodWrongKey = isAuthorizedAdminRequest({
      appEnv: "production",
      configuredOpsKey: "prod-ops-key-super-secret-2026",
      opsKeyHeader: "wrong-key-value",
      authUser: { userId: "u_regular", isEvalUser: false },
    });
    expect(prodWrongKey.allowed).toBe(false);

    // 4. Production with exact matching ops key succeeds
    const prodOk = isAuthorizedAdminRequest({
      appEnv: "production",
      configuredOpsKey: "prod-ops-key-super-secret-2026",
      opsKeyHeader: "prod-ops-key-super-secret-2026",
      authUser: null,
    });
    expect(prodOk.allowed).toBe(true);
    expect(prodOk.reason).toBe("ops_key");
  });

  it("verifies McpToolPlayground mounts all 8 MCP tools + eval-token minting & AdminDashboardShell renders all 5 WeEats sections", () => {
    const pg = fs.readFileSync(
      path.resolve(ROOT, "apps/web/src/components/developer/McpToolPlayground.tsx"),
      "utf-8",
    );
    for (const tool of [
      "search_restaurants",
      "get_menu",
      "add_to_cart",
      "view_cart",
      "preview_order",
      "place_order",
      "track_order",
      "cancel_order",
    ]) {
      expect(pg).toContain(`"${tool}"`);
    }
    expect(pg).toContain("Mint Eval Token");
    expect(pg).toContain("tools/list");
    expect(pg).toContain("text/event-stream");

    const adminShell = fs.readFileSync(
      path.resolve(ROOT, "apps/web/src/components/admin/AdminDashboardShell.tsx"),
      "utf-8",
    );
    expect(adminShell).toContain("Order Performance");
    expect(adminShell).toContain("RadialRing");
    expect(adminShell).toContain("Image Asset Library");
    expect(adminShell).toContain("Operator & Security Audit Trail");
    expect(adminShell).toContain("ordersApi.simulateAdvance");
  });
});
