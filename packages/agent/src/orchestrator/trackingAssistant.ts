import {
  cancelOrder,
  computeOrderLifecycleProjection,
  getOrderById,
  resolveOrderSimulatorConfig,
} from "@twiggy/commerce";
import {
  type GenieIntentInterpretation,
  type GenieToolTraceEntry,
  type OrderLifecycleProjection,
  type OrderView,
} from "@twiggy/contracts";
import { normalizeUnknownError } from "@twiggy/shared";
import type { GenieToolCommerceDeps } from "../llm/tools";

export interface TrackingAssistantResult {
  order: OrderView | null;
  lifecycle: OrderLifecycleProjection | null;
  summaryText: string;
  errorCode: string | null;
}

/**
 * Component 7 — Tracking Assistant.
 * Reports deterministic order lifecycle status, progress %, next-stage countdown,
 * and handles owner-scoped order cancellation within the PLACED/ACCEPTED window.
 */
export async function assistOrderTracking(params: {
  userId: string;
  interpretation: GenieIntentInterpretation;
  cancelReason?: string;
  correlationId?: string;
  deps?: Partial<Pick<GenieToolCommerceDeps, "getOrderById" | "cancelOrder">>;
  toolTraces: GenieToolTraceEntry[];
}): Promise<TrackingAssistantResult> {
  const orderId = params.interpretation.targetOrderId;
  if (!orderId) {
    return {
      order: null,
      lifecycle: null,
      summaryText:
        params.interpretation.clarificationQuestion ??
        "Please provide the order ID you would like to track or cancel.",
      errorCode: null,
    };
  }

  const runTrack = params.deps?.getOrderById ?? getOrderById;
  const runCancel = params.deps?.cancelOrder ?? cancelOrder;
  const t0 = Date.now();

  if (params.interpretation.intent === "cancel_order") {
    try {
      const order = await runCancel(params.userId, orderId, {
        reason: params.cancelReason ?? "Cancelled by customer via Genie",
      });
      params.toolTraces.push({
        stepIndex: params.toolTraces.length,
        toolCallId: `tc_cancel_order_${t0}`,
        toolName: "cancel_order",
        args: { orderId },
        ok: true,
        errorCode: null,
        durationMs: Math.max(0, Date.now() - t0),
        timestamp: new Date().toISOString(),
      });
      return {
        order,
        lifecycle: null,
        summaryText: `Order ${order.id} from ${order.restaurant.name} has been cancelled.`,
        errorCode: null,
      };
    } catch (err) {
      const normalized = normalizeUnknownError(err, params.correlationId);
      params.toolTraces.push({
        stepIndex: params.toolTraces.length,
        toolCallId: `tc_cancel_order_err_${t0}`,
        toolName: "cancel_order",
        args: { orderId },
        ok: false,
        errorCode: normalized.body.error.code,
        durationMs: Math.max(0, Date.now() - t0),
        timestamp: new Date().toISOString(),
      });
      return {
        order: null,
        lifecycle: null,
        summaryText: normalized.body.error.message,
        errorCode: normalized.body.error.code,
      };
    }
  }

  try {
    const order = await runTrack(params.userId, orderId);
    const lifecycle = computeOrderLifecycleProjection({
      orderId: order.id,
      placedAt: new Date(order.placedAt),
      currentStatus: order.status,
      events: order.statusEvents,
      config: resolveOrderSimulatorConfig(),
    });

    params.toolTraces.push({
      stepIndex: params.toolTraces.length,
      toolCallId: `tc_track_order_${t0}`,
      toolName: "track_order",
      args: { orderId, includeLifecycleProjection: true },
      ok: true,
      errorCode: null,
      durationMs: Math.max(0, Date.now() - t0),
      timestamp: new Date().toISOString(),
    });

    const nextHint = lifecycle.nextStatus
      ? ` Next stage: ${lifecycle.nextStatus} in ~${lifecycle.secondsUntilNextTransition ?? 0}s.`
      : "";
    return {
      order,
      lifecycle,
      summaryText: `Order ${order.id} (${order.restaurant.name}) is currently ${order.status} (${lifecycle.progressPercent}% complete).${nextHint}`,
      errorCode: null,
    };
  } catch (err) {
    const normalized = normalizeUnknownError(err, params.correlationId);
    params.toolTraces.push({
      stepIndex: params.toolTraces.length,
      toolCallId: `tc_track_order_err_${t0}`,
      toolName: "track_order",
      args: { orderId },
      ok: false,
      errorCode: normalized.body.error.code,
      durationMs: Math.max(0, Date.now() - t0),
      timestamp: new Date().toISOString(),
    });
    return {
      order: null,
      lifecycle: null,
      summaryText: normalized.body.error.message,
      errorCode: normalized.body.error.code,
    };
  }
}
