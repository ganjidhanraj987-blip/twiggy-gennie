import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import {
  assertMcpUserAuthorized,
  buildJsonRpcErrorPayload,
  buildMcpServerInfo,
  buildMcpToolErrorResult,
  buildMcpToolSuccessResult,
  createMcpExecutionContext,
  createTwiggyMcpServer,
  JSON_RPC_ERROR_CODES,
  MCP_TOOL_NAMES,
  resolveMcpServerConfig,
  verifyMcpBearerHeader,
} from "@twiggy/mcp-server";
import {
  ERROR_CODES,
  McpServerInfoResponseSchema,
  McpToolErrorEnvelopeSchema,
  McpToolSuccessEnvelopeSchema,
} from "@twiggy/contracts";
import { AppError } from "@twiggy/shared";

describe("Phase 07 · Step 7.1 — Remote MCP Server Setup", () => {
  const testSecret = "step-7-1-test-jwt-secret-at-least-32-chars!!";
  const authUser = {
    userId: "user_mcp_1",
    email: "eval1@eval.twiggy.local",
    isEvalUser: true,
    tokenType: "eval" as const,
  };

  it("resolves runtime config and exposes schema-valid public MCP server info", () => {
    const cfg = resolveMcpServerConfig({
      MCP_PORT: "4105",
      HOST: "127.0.0.1",
      CORS_ORIGIN: "http://localhost:3000,https://twiggy.example.com",
      MCP_ENABLE_JSON_RESPONSE: "true",
      MCP_REQUEST_TIMEOUT_MS: "45000",
      MCP_RATE_LIMIT_MAX: "250",
    });
    expect(cfg.port).toBe(4105);
    expect(cfg.corsOrigins).toEqual(["http://localhost:3000", "https://twiggy.example.com"]);
    expect(cfg.enableJsonResponse).toBe(true);
    expect(cfg.requestTimeoutMs).toBe(45000);

    const info = buildMcpServerInfo(cfg);
    const parsed = McpServerInfoResponseSchema.parse(info);
    expect(parsed.transport).toBe("streamable-http");
    expect(parsed.sessionMode).toBe("stateless-per-request");
    expect(parsed.auth.acceptsBrowserSessionCookies).toBe(false);
    expect(parsed.toolCount).toBe(8);
    expect(parsed.tools).toEqual([...MCP_TOOL_NAMES]);
  });

  it("enforces Bearer JWT auth and strictly rejects browser session cookies & cross-user access", () => {
    const validBearer = jwt.sign(
      { sub: "user_mcp_1", email: "eval1@eval.twiggy.local", isEvalUser: true, tokenType: "eval" },
      testSecret,
      { algorithm: "HS256", issuer: "twiggy-genie", audience: "twiggy-api", expiresIn: "1h" },
    );
    const verified = verifyMcpBearerHeader(`Bearer ${validBearer}`, testSecret);
    expect(verified.userId).toBe("user_mcp_1");
    expect(verified.tokenType).toBe("eval");

    // Browser session token MUST be rejected on /mcp
    const sessionJwt = jwt.sign(
      { sub: "user_web_1", email: "web@twiggy.local", isEvalUser: false, tokenType: "session" },
      testSecret,
      { algorithm: "HS256", issuer: "twiggy-genie", audience: "twiggy-api", expiresIn: "1h" },
    );
    expect(() => verifyMcpBearerHeader(`Bearer ${sessionJwt}`, testSecret)).toThrow(
      /session cookies are not accepted/i,
    );

    // Per-user authorization guard blocks cross-user access with 403 FORBIDDEN
    expect(() => assertMcpUserAuthorized(authUser, "user_mcp_1", "cart")).not.toThrow();
    expect(() => assertMcpUserAuthorized(authUser, "user_other_2", "order")).toThrow(
      /not authorized/i,
    );
  });

  it("builds MCP 2025-03-26 structured outputs (content + structuredContent) with untrusted catalog framing", () => {
    const ctx = createMcpExecutionContext(authUser, "corr_mcp_71");
    const startedAt = Date.now() - 12;

    const okRes = buildMcpToolSuccessResult(
      "search_restaurants",
      { restaurants: [{ id: "R001", name: "Spice House" }], total: 1 },
      ctx,
      startedAt,
      { untrustedCatalog: true },
    );

    const parsedSuccess = McpToolSuccessEnvelopeSchema.parse(okRes.structuredContent);
    expect(parsedSuccess.ok).toBe(true);
    expect(parsedSuccess.tool).toBe("search_restaurants");
    expect(parsedSuccess._security?.trustLevel).toBe("UNTRUSTED_CATALOG_DATA");
    expect(parsedSuccess.meta.requestId).toBe("corr_mcp_71");
    expect(parsedSuccess.meta.userId).toBe("user_mcp_1");
    expect(JSON.parse(okRes.content[0]!.text)).toEqual(okRes.structuredContent);

    const errRes = buildMcpToolErrorResult(
      "add_to_cart",
      new AppError(ERROR_CODES.ALLERGEN_CONFLICT, "Dish contains blocked allergen: peanut", 422, {
        conflicts: ["peanut"],
      }),
      ctx,
      startedAt,
    );

    expect(errRes.isError).toBe(true);
    const parsedErr = McpToolErrorEnvelopeSchema.parse(errRes.structuredContent);
    expect(parsedErr.ok).toBe(false);
    expect(parsedErr.error.code).toBe("ALLERGEN_CONFLICT");
    expect(parsedErr.error.statusCode).toBe(422);
    expect(parsedErr.error.correlationId).toBe("corr_mcp_71");
    expect(JSON.parse(errRes.content[0]!.text)).toEqual(errRes.structuredContent);
  });

  it("produces compliant JSON-RPC 2.0 error envelopes and instantiates per-request McpServer cleanly", () => {
    const rpcErr = buildJsonRpcErrorPayload({
      code: JSON_RPC_ERROR_CODES.METHOD_NOT_ALLOWED,
      message: "HTTP method PUT is not allowed on /mcp.",
      data: { allowedMethods: ["POST", "GET", "DELETE", "OPTIONS"] },
    });
    expect(rpcErr.jsonrpc).toBe("2.0");
    expect(rpcErr.error.code).toBe(-32005);
    expect(rpcErr.id).toBeNull();

    const server = createTwiggyMcpServer(authUser, "corr_server_inst");
    expect(server).toBeDefined();
    expect(MCP_TOOL_NAMES).toHaveLength(8);
  });
});
