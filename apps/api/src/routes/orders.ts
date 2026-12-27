import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { API_V1_PREFIX, ERROR_CODES } from "@twiggy/contracts";
import {
  buildOrderTrackingSsePayload,
  cancelOrder,
  formatOrderSseFrame,
  getConfirmationById,
  getOrderById,
  getOrderLifecycle,
  listUserConfirmations,
  listUserOrders,
  liveOrderEventBus,
  placeOrder,
  previewOrder,
  resolveOrderSimulatorConfig,
  revokeConfirmation,
  simulateAdvanceOrder,
  updateOrderStatus,
} from "@twiggy/commerce";
import { AppError } from "@twiggy/shared";
import { optionalAuth, requireAuth } from "../plugins/auth";

async function handlePreviewOrder(request: FastifyRequest, reply: FastifyReply) {
  const preview = await previewOrder(request.authUser!.userId, request.body, request.id);
  return reply.status(201).send(preview);
}

async function handlePlaceOrder(request: FastifyRequest, reply: FastifyReply) {
  const order = await placeOrder(request.authUser!.userId, request.body, request.id);
  return reply.status(201).send(order);
}

async function handleListOrders(request: FastifyRequest, reply: FastifyReply) {
  const page = await listUserOrders(request.authUser!.userId, request.query);
  return reply.status(200).send(page);
}

async function handleListConfirmations(request: FastifyRequest, reply: FastifyReply) {
  const query = (request.query ?? {}) as { limit?: string };
  const limit = query.limit ? Number(query.limit) : 20;
  const result = await listUserConfirmations(
    request.authUser!.userId,
    Number.isFinite(limit) ? limit : 20,
  );
  return reply.status(200).send(result);
}

async function handleGetConfirmation(request: FastifyRequest, reply: FastifyReply) {
  const { confirmationId } = request.params as { confirmationId: string };
  const result = await getConfirmationById(request.authUser!.userId, confirmationId);
  return reply.status(200).send(result);
}

async function handleRevokeConfirmation(request: FastifyRequest, reply: FastifyReply) {
  const { confirmationId } = request.params as { confirmationId: string };
  const result = await revokeConfirmation(request.authUser!.userId, confirmationId);
  return reply.status(200).send(result);
}

async function handleGetSimulatorConfig(_request: FastifyRequest, reply: FastifyReply) {
  return reply.status(200).send(resolveOrderSimulatorConfig());
}

async function handleTrackOrder(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const order = await getOrderById(request.authUser!.userId, id);
  return reply.status(200).send(order);
}

async function handleGetOrderLifecycle(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const result = await getOrderLifecycle(request.authUser!.userId, id);
  return reply.status(200).send(result);
}

async function handleSimulateAdvanceOrder(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const result = await simulateAdvanceOrder(request.authUser!.userId, id, request.body);
  return reply.status(200).send(result);
}

async function handleCancelOrder(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const order = await cancelOrder(request.authUser!.userId, id, request.body);
  return reply.status(200).send(order);
}

function resolveSsePollIntervalMs(): number {
  const raw = Number(process.env.ORDER_SSE_POLL_INTERVAL_MS ?? 5000);
  return Number.isFinite(raw) && raw >= 500 ? Math.min(30000, Math.round(raw)) : 5000;
}

/**
 * Step 10.1 — Authenticated User-Wide Order SSE Stream (`GET /api/orders/stream`).
 * Pushes real-time status updates for all active orders belonging ONLY to the
 * authenticated user into Genie chat, Order History, and the global Notification Bell.
 */
async function handleStreamUserOrders(request: FastifyRequest, reply: FastifyReply) {
  const userId = request.authUser!.userId;

  // Fetch initial active orders snapshot BEFORE hijacking response
  const initialPage = await listUserOrders(userId, { activeOnly: true, page: 1, limit: 20 });

  const reqOrigin = request.headers.origin;
  const corsHeaders: Record<string, string> = reqOrigin
    ? {
        "Access-Control-Allow-Origin": reqOrigin,
        "Access-Control-Allow-Credentials": "true",
        Vary: "Origin",
      }
    : {};
  reply.hijack();
  reply.raw.writeHead(200, {
    ...corsHeaders,
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
    "x-correlation-id": request.id,
  });

  const writeSafe = (frame: string) => {
    if (!reply.raw.writableEnded) {
      reply.raw.write(frame);
    }
  };

  writeSafe(
    formatOrderSseFrame("connected", {
      scope: "user",
      userId,
      activeOrderCount: initialPage.orders.length,
      timestamp: new Date().toISOString(),
    }),
  );

  for (const ord of initialPage.orders) {
    const snap = buildOrderTrackingSsePayload({ order: ord, source: "snapshot" });
    writeSafe(
      formatOrderSseFrame(
        "order-snapshot",
        snap as unknown as Record<string, unknown>,
        snap.eventId,
      ),
    );
  }

  const unsubscribe = liveOrderEventBus.subscribeUser(userId, (payload) => {
    writeSafe(
      formatOrderSseFrame(
        "order-status",
        payload as unknown as Record<string, unknown>,
        payload.eventId,
      ),
    );
  });

  // Periodic deterministic simulator catch-up tick (publishes via liveOrderEventBus when stage advances)
  const pollTimer = setInterval(() => {
    void listUserOrders(userId, { activeOnly: true, page: 1, limit: 20 }).catch(() => undefined);
  }, resolveSsePollIntervalMs());

  const heartbeatTimer = setInterval(() => {
    writeSafe(
      formatOrderSseFrame("heartbeat", {
        scope: "user",
        timestamp: new Date().toISOString(),
      }),
    );
  }, 15000);

  const cleanup = () => {
    clearInterval(pollTimer);
    clearInterval(heartbeatTimer);
    unsubscribe();
    if (!reply.raw.writableEnded) {
      reply.raw.end();
    }
  };

  request.raw.on("close", cleanup);
  request.raw.on("error", cleanup);
}

/**
 * Step 10.1 — Authenticated Single-Order Live SSE Stream (`GET /api/orders/:id/stream`).
 * Verifies strict order ownership (403/404) before opening SSE, sends initial snapshot,
 * streams deterministic lifecycle transitions, and closes cleanly once terminal.
 */
async function handleStreamOrderById(request: FastifyRequest, reply: FastifyReply) {
  const userId = request.authUser!.userId;
  const { id } = request.params as { id: string };

  // Strict ownership check BEFORE hijack (returns JSON 403/404 if unauthorized or missing)
  const initial = await getOrderLifecycle(userId, id);

  const reqOrigin = request.headers.origin;
  const corsHeaders: Record<string, string> = reqOrigin
    ? {
        "Access-Control-Allow-Origin": reqOrigin,
        "Access-Control-Allow-Credentials": "true",
        Vary: "Origin",
      }
    : {};
  reply.hijack();
  reply.raw.writeHead(200, {
    ...corsHeaders,
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
    "x-correlation-id": request.id,
  });

  const writeSafe = (frame: string) => {
    if (!reply.raw.writableEnded) {
      reply.raw.write(frame);
    }
  };

  writeSafe(
    formatOrderSseFrame("connected", {
      scope: "order",
      orderId: id,
      timestamp: new Date().toISOString(),
    }),
  );

  const initPayload = buildOrderTrackingSsePayload({
    order: initial.order,
    lifecycle: initial.lifecycle,
    source: "snapshot",
  });
  writeSafe(
    formatOrderSseFrame(
      "order-snapshot",
      initPayload as unknown as Record<string, unknown>,
      initPayload.eventId,
    ),
  );

  if (initPayload.isTerminal) {
    reply.raw.end();
    return;
  }

  let closed = false;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let unsubscribe = () => {};

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (pollTimer) clearInterval(pollTimer);
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    unsubscribe();
    if (!reply.raw.writableEnded) {
      reply.raw.end();
    }
  };

  unsubscribe = liveOrderEventBus.subscribeUser(
    userId,
    (payload) => {
      writeSafe(
        formatOrderSseFrame(
          "order-status",
          payload as unknown as Record<string, unknown>,
          payload.eventId,
        ),
      );
      if (payload.isTerminal) {
        cleanup();
      }
    },
    id,
  );

  pollTimer = setInterval(() => {
    void getOrderLifecycle(userId, id)
      .then((res) => {
        if (res.lifecycle.isTerminal) cleanup();
      })
      .catch(() => undefined);
  }, resolveSsePollIntervalMs());

  heartbeatTimer = setInterval(() => {
    writeSafe(
      formatOrderSseFrame("heartbeat", {
        scope: "order",
        orderId: id,
        timestamp: new Date().toISOString(),
      }),
    );
  }, 15000);

  request.raw.on("close", cleanup);
  request.raw.on("error", cleanup);
}

async function handleUpdateOrderStatus(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const opsKey = process.env.OPS_SERVICE_KEY;
  const providedKey = request.headers["x-twiggy-ops-key"];
  if (opsKey && providedKey !== opsKey) {
    throw new AppError(
      ERROR_CODES.FORBIDDEN,
      "Only authorized simulator or restaurant operations services may update order status.",
      403,
    );
  }
  const order = await updateOrderStatus(id, request.body);
  return reply.status(200).send(order);
}

/**
 * Registers Step 5.5, 6.6 & 6.7 Order, Confirmation & Lifecycle Simulator endpoints.
 * Static subpaths (/preview, /confirmations*, /simulator/config) are registered BEFORE /:id.
 */
export async function registerOrderRoutes(app: FastifyInstance): Promise<void> {
  for (const prefix of ["/api/orders", `${API_V1_PREFIX}/orders`]) {
    app.post(`${prefix}/preview`, { preHandler: [requireAuth] }, handlePreviewOrder);
    app.get(`${prefix}/simulator/config`, { preHandler: [optionalAuth] }, handleGetSimulatorConfig);
    app.get(`${prefix}/confirmations`, { preHandler: [requireAuth] }, handleListConfirmations);
    app.get(
      `${prefix}/confirmations/:confirmationId`,
      { preHandler: [requireAuth] },
      handleGetConfirmation,
    );
    app.post(
      `${prefix}/confirmations/:confirmationId/revoke`,
      { preHandler: [requireAuth] },
      handleRevokeConfirmation,
    );
    app.post(prefix, { preHandler: [requireAuth] }, handlePlaceOrder);
    app.get(prefix, { preHandler: [requireAuth] }, handleListOrders);
    app.get(`${prefix}/stream`, { preHandler: [requireAuth] }, handleStreamUserOrders);
    app.get(`${prefix}/:id/stream`, { preHandler: [requireAuth] }, handleStreamOrderById);
    app.get(`${prefix}/:id/lifecycle`, { preHandler: [requireAuth] }, handleGetOrderLifecycle);
    app.post(
      `${prefix}/:id/simulate-advance`,
      { preHandler: [requireAuth] },
      handleSimulateAdvanceOrder,
    );
    app.get(`${prefix}/:id`, { preHandler: [requireAuth] }, handleTrackOrder);
    app.post(`${prefix}/:id/cancel`, { preHandler: [requireAuth] }, handleCancelOrder);
    app.patch(`${prefix}/:id/status`, { preHandler: [requireAuth] }, handleUpdateOrderStatus);
  }
}
