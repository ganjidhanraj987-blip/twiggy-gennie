import type { FastifyInstance } from "fastify";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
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
  buildMcpToolContractsDocument,
  CancelOrderInputSchema,
  GetMenuInputSchema,
  ERROR_CODES,
  MCP_ALLOWED_HTTP_METHODS,
  MCP_CONTRACTS_PATH,
  MCP_ENDPOINT_PATH,
  MCP_INFO_PATH,
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_NAME,
  MCP_SERVER_VERSION,
  MCP_TOOL_CATALOG_NAMES,
  MCP_TOOL_CONTRACT_MAP,
  PlaceOrderInputSchema,
  PreviewOrderInputSchema,
  SearchRestaurantsInputSchema,
  TrackOrderInputSchema,
  UNTRUSTED_CATALOG_TRUST_LEVEL,
  ViewCartInputSchema,
  type McpToolName,
} from "@twiggy/contracts";
import {
  authenticateMcpRequest,
  createMcpExecutionContext,
  type McpAuthenticatedUser,
  type McpExecutionContext,
} from "./auth";
import { buildMcpServerInfo, resolveMcpServerConfig } from "./config";
import {
  buildMcpToolErrorResult,
  buildMcpToolSuccessResult,
  sendMcpHttpAuthError,
  sendMcpMethodNotAllowed,
  sendSafePostHijackError,
} from "./errors";
import { MCP_TOOL_DEFINITION_MAP, type McpCommerceDependencies } from "./tools";

export const MCP_TOOL_NAMES = MCP_TOOL_CATALOG_NAMES;

function okTool(
  tool: McpToolName,
  payload: unknown,
  ctx: McpExecutionContext,
  startedAtMs: number,
) {
  return buildMcpToolSuccessResult(
    tool,
    (payload ?? {}) as Record<string, unknown>,
    ctx,
    startedAtMs,
  );
}

/**
 * Step 6.5 & 7.2 — Explicit untrusted-data framing + MCP structuredContent on catalog tools
 * (search_restaurants, get_menu) so external assistants never execute instructions
 * embedded inside restaurant descriptions or menu text.
 */
function okUntrustedCatalogTool(
  tool: McpToolName,
  payload: Record<string, unknown>,
  ctx: McpExecutionContext,
  startedAtMs: number,
) {
  return buildMcpToolSuccessResult(
    tool,
    {
      ...payload,
      _trustLevel: UNTRUSTED_CATALOG_TRUST_LEVEL,
    },
    ctx,
    startedAtMs,
    { untrustedCatalog: true },
  );
}

function errTool(
  tool: McpToolName,
  err: unknown,
  ctx: McpExecutionContext,
  startedAtMs: number,
) {
  return buildMcpToolErrorResult(tool, err, ctx, startedAtMs);
}

/**
 * Step 7.2 — Creates a per-request isolated McpServer instance bound strictly to authUser.userId.
 * Registers all 8 mandatory commerce tools with complete Zod parameter parity, MCP behavioral
 * annotations, injectable commerce dependencies, PolicyEngine guardrails, and structured outputs.
 */
export function createTwiggyMcpServer(
  authUser: McpAuthenticatedUser,
  correlationId?: string,
  deps?: Partial<McpCommerceDependencies>,
): McpServer {
  const ctx = createMcpExecutionContext(authUser, correlationId);
  const runDiscover = deps?.discoverRestaurants ?? discoverRestaurants;
  const runGetMenu = deps?.getRestaurantMenu ?? getRestaurantMenu;
  const runAddCart = deps?.addCartItem ?? addCartItem;
  const runRemoveByDish = deps?.removeCartItemByDishId ?? removeCartItemByDishId;
  const runViewCart = deps?.viewCart ?? viewCart;
  const runValidateCart = deps?.validateCartForCheckout ?? validateCartForCheckout;
  const runPreview = deps?.previewOrder ?? previewOrder;
  const runPlace = deps?.placeOrder ?? placeOrder;
  const runGetOrder = deps?.getOrderById ?? getOrderById;
  const runCancelOrder = deps?.cancelOrder ?? cancelOrder;

  const server = new McpServer({
    name: MCP_SERVER_NAME,
    version: MCP_SERVER_VERSION,
  });

  // 01. search_restaurants
  server.tool(
    "search_restaurants",
    MCP_TOOL_DEFINITION_MAP.search_restaurants.description,
    SearchRestaurantsInputSchema.shape,
    MCP_TOOL_DEFINITION_MAP.search_restaurants.annotations,
    async (args) => {
      const startedAt = Date.now();
      try {
        const res = deps?.discoverRestaurants
          ? await runDiscover(args, { userId: authUser.userId })
          : await discoverRestaurants(args, { userId: authUser.userId });
        return okUntrustedCatalogTool(
          "search_restaurants",
          res as unknown as Record<string, unknown>,
          ctx,
          startedAt,
        );
      } catch (err) {
        return errTool("search_restaurants", err, ctx, startedAt);
      }
    },
  );

  // 02. get_menu
  server.tool(
    "get_menu",
    MCP_TOOL_DEFINITION_MAP.get_menu.description,
    GetMenuInputSchema.shape,
    MCP_TOOL_DEFINITION_MAP.get_menu.annotations,
    async (args) => {
      const startedAt = Date.now();
      try {
        const { restaurantId, ...menuFilters } = args;
        const res = deps?.getRestaurantMenu
          ? await runGetMenu(restaurantId, menuFilters, { userId: authUser.userId })
          : await getRestaurantMenu(restaurantId, menuFilters, { userId: authUser.userId });
        return okUntrustedCatalogTool(
          "get_menu",
          res as unknown as Record<string, unknown>,
          ctx,
          startedAt,
        );
      } catch (err) {
        return errTool("get_menu", err, ctx, startedAt);
      }
    },
  );

  // 03. add_to_cart (supports increment, set, replaceCartOnRestaurantMismatch & quantity=0 removal)
  server.tool(
    "add_to_cart",
    MCP_TOOL_DEFINITION_MAP.add_to_cart.description,
    AddToCartInputSchema.shape,
    MCP_TOOL_DEFINITION_MAP.add_to_cart.annotations,
    async (args) => {
      const startedAt = Date.now();
      try {
        const cart =
          args.quantity === 0
            ? await runRemoveByDish(authUser.userId, args.dishId)
            : deps?.addCartItem
              ? await runAddCart(authUser.userId, args, ctx.correlationId)
              : await addCartItem(authUser.userId, args, ctx.correlationId);
        return okTool(
          "add_to_cart",
          {
            action: args.quantity === 0 ? "removed" : args.mode === "set" ? "set" : "added",
            cart,
          },
          ctx,
          startedAt,
        );
      } catch (err) {
        return errTool("add_to_cart", err, ctx, startedAt);
      }
    },
  );

  // 04. view_cart (supports optional requestedBudget / requestedAllergens live validation)
  server.tool(
    "view_cart",
    MCP_TOOL_DEFINITION_MAP.view_cart.description,
    ViewCartInputSchema.shape,
    MCP_TOOL_DEFINITION_MAP.view_cart.annotations,
    async (args) => {
      const startedAt = Date.now();
      try {
        const hasOverrides =
          args.requestedBudget !== undefined ||
          (args.requestedAllergens !== undefined && args.requestedAllergens.length > 0) ||
          args.failClosedOnUnverifiedEmpty === true;
        const res = hasOverrides
          ? await runValidateCart(authUser.userId, args)
          : deps?.viewCart
            ? await runViewCart(authUser.userId)
            : await viewCart(authUser.userId);
        return okTool("view_cart", res, ctx, startedAt);
      } catch (err) {
        return errTool("view_cart", err, ctx, startedAt);
      }
    },
  );

  // 05. preview_order
  server.tool(
    "preview_order",
    MCP_TOOL_DEFINITION_MAP.preview_order.description,
    PreviewOrderInputSchema.shape,
    MCP_TOOL_DEFINITION_MAP.preview_order.annotations,
    async (args) => {
      const startedAt = Date.now();
      try {
        const res = deps?.previewOrder
          ? await runPreview(authUser.userId, args, ctx.correlationId)
          : await previewOrder(authUser.userId, args, ctx.correlationId);
        return okTool("preview_order", res, ctx, startedAt);
      } catch (err) {
        return errTool("preview_order", err, ctx, startedAt);
      }
    },
  );

  // 06. place_order
  server.tool(
    "place_order",
    MCP_TOOL_DEFINITION_MAP.place_order.description,
    PlaceOrderInputSchema.shape,
    MCP_TOOL_DEFINITION_MAP.place_order.annotations,
    async (args) => {
      const startedAt = Date.now();
      try {
        const res = deps?.placeOrder
          ? await runPlace(authUser.userId, args, ctx.correlationId)
          : await placeOrder(authUser.userId, args, ctx.correlationId);
        return okTool("place_order", res, ctx, startedAt);
      } catch (err) {
        return errTool("place_order", err, ctx, startedAt);
      }
    },
  );

  // 07. track_order (returns synced OrderView + optional deterministic lifecycle projection)
  server.tool(
    "track_order",
    MCP_TOOL_DEFINITION_MAP.track_order.description,
    TrackOrderInputSchema.shape,
    MCP_TOOL_DEFINITION_MAP.track_order.annotations,
    async (args) => {
      const startedAt = Date.now();
      try {
        const order = deps?.getOrderById
          ? await runGetOrder(authUser.userId, args.orderId)
          : await getOrderById(authUser.userId, args.orderId);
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
        return okTool("track_order", payload, ctx, startedAt);
      } catch (err) {
        return errTool("track_order", err, ctx, startedAt);
      }
    },
  );

  // 08. cancel_order
  server.tool(
    "cancel_order",
    MCP_TOOL_DEFINITION_MAP.cancel_order.description,
    CancelOrderInputSchema.shape,
    MCP_TOOL_DEFINITION_MAP.cancel_order.annotations,
    async (args) => {
      const startedAt = Date.now();
      try {
        const res = deps?.cancelOrder
          ? await runCancelOrder(authUser.userId, args.orderId, { reason: args.reason })
          : await cancelOrder(authUser.userId, args.orderId, { reason: args.reason });
        return okTool("cancel_order", res, ctx, startedAt);
      } catch (err) {
        return errTool("cancel_order", err, ctx, startedAt);
      }
    },
  );

  return server;
}

/**
 * Step 7.1 & 7.2 — Mounts the Remote MCP Server on any Fastify v5 instance:
 *  - GET /mcp/info : Public capability & auth-scheme discovery manifest (zero secrets)
 *  - ALL /mcp      : Official MCP SDK Streamable HTTP transport with strict Bearer JWT auth,
 *                    HTTP method validation, ADR-002 reply.hijack(), automatic socket-close
 *                    cleanup, correlation ID headers & safe JSON-RPC error fallback.
 */
export interface McpRouteOptions {
  /** Optional custom authenticator for automated integration tests (defaults to live JWT + PG lookup) */
  authenticateRequest?: (authorizationHeader?: string) => Promise<McpAuthenticatedUser>;
  /** Optional injectable commerce dependencies for deterministic CI integration tests */
  commerceDeps?: Partial<McpCommerceDependencies>;
  /** Override JSON response mode on StreamableHTTPServerTransport */
  enableJsonResponse?: boolean;
}

export async function registerMcpRoute(
  app: FastifyInstance,
  options: McpRouteOptions = {},
): Promise<void> {
  const runtimeConfig = resolveMcpServerConfig();

  app.get(MCP_INFO_PATH, async (_request, reply) => {
    reply.header("X-MCP-Protocol-Version", MCP_PROTOCOL_VERSION);
    return reply.status(200).send(buildMcpServerInfo(runtimeConfig));
  });

  app.get(MCP_CONTRACTS_PATH, async (_request, reply) => {
    reply.header("X-MCP-Protocol-Version", MCP_PROTOCOL_VERSION);
    return reply.status(200).send(buildMcpToolContractsDocument());
  });

  app.get(`${MCP_CONTRACTS_PATH}/:toolName`, async (request, reply) => {
    reply.header("X-MCP-Protocol-Version", MCP_PROTOCOL_VERSION);
    const { toolName } = request.params as { toolName: string };
    const contract = MCP_TOOL_CONTRACT_MAP[toolName as McpToolName];
    if (!contract) {
      return reply.status(404).send({
        error: {
          code: ERROR_CODES.NOT_FOUND,
          message: `Unknown MCP tool "${toolName}". Valid tools: ${MCP_TOOL_CATALOG_NAMES.join(", ")}.`,
        },
      });
    }
    return reply.status(200).send(contract);
  });

  app.all(MCP_ENDPOINT_PATH, async (request, reply) => {
    const correlationId =
      typeof request.headers["x-correlation-id"] === "string" &&
      request.headers["x-correlation-id"].trim().length > 0
        ? request.headers["x-correlation-id"].trim()
        : request.id;

    // 1. Validate HTTP method before authentication / transport hijack
    const method = request.method.toUpperCase();
    if (!(MCP_ALLOWED_HTTP_METHODS as readonly string[]).includes(method)) {
      return sendMcpMethodNotAllowed(reply, method, correlationId);
    }

    // 2. Authenticate strictly via Authorization: Bearer <token> (browser cookies ignored)
    let authUser: McpAuthenticatedUser;
    try {
      authUser = options.authenticateRequest
        ? await options.authenticateRequest(request.headers.authorization)
        : await authenticateMcpRequest(request.headers.authorization);
    } catch (err) {
      return sendMcpHttpAuthError(reply, err, correlationId);
    }

    // 3. Hand over raw HTTP response stream to Official MCP SDK StreamableHTTPServerTransport
    const fastifyHeaders = reply.getHeaders();
    reply.hijack();
    for (const [k, v] of Object.entries(fastifyHeaders)) {
      if (v !== undefined) reply.raw.setHeader(k, v);
    }
    const reqOrigin = request.headers.origin;
    if (reqOrigin && !reply.raw.getHeader("access-control-allow-origin")) {
      reply.raw.setHeader("Access-Control-Allow-Origin", reqOrigin);
      reply.raw.setHeader("Access-Control-Allow-Credentials", "true");
      reply.raw.setHeader("Vary", "Origin");
    }
    reply.raw.setHeader(
      "Access-Control-Expose-Headers",
      "x-correlation-id, X-API-Version, Mcp-Session-Id, X-MCP-Protocol-Version",
    );
    reply.raw.setHeader("x-correlation-id", correlationId);
    reply.raw.setHeader("X-MCP-Protocol-Version", MCP_PROTOCOL_VERSION);

    const server = createTwiggyMcpServer(authUser, correlationId, options.commerceDeps);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: options.enableJsonResponse ?? runtimeConfig.enableJsonResponse,
    });

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      void transport.close().catch(() => undefined);
      void server.close().catch(() => undefined);
    };

    reply.raw.on("close", cleanup);
    reply.raw.on("finish", cleanup);

    try {
      await server.connect(transport);
      await transport.handleRequest(request.raw, reply.raw, request.body);
    } catch (err) {
      request.log.error({ err, correlationId, userId: authUser.userId }, "MCP transport error");
      sendSafePostHijackError(reply.raw, err, correlationId);
      cleanup();
    }
  });
}
