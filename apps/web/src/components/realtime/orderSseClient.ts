import type {
  OrderNotificationItem,
  OrderStatus,
  OrderStreamEventType,
  OrderTrackingSsePayload,
  OrderView,
} from "@twiggy/contracts";
import { API_BASE_URL } from "../../lib/api";

export interface ParsedOrderSseFrame {
  id?: string;
  event: OrderStreamEventType;
  data: Record<string, unknown>;
}

/**
 * Pure, chunk-safe SSE parser for `/api/orders/stream` and `/api/orders/:id/stream`.
 */
export function parseOrderSseBuffer(
  buffer: string,
): { frames: ParsedOrderSseFrame[]; remainder: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
  const remainder = blocks.pop() ?? "";
  const frames: ParsedOrderSseFrame[] = [];

  for (const rawBlock of blocks) {
    const trimmed = rawBlock.trim();
    if (!trimmed) continue;

    let id: string | undefined;
    let event: OrderStreamEventType = "order-status";
    const dataLines: string[] = [];

    for (const line of trimmed.split("\n")) {
      if (line.startsWith("id:")) {
        id = line.slice("id:".length).trim();
      } else if (line.startsWith("event:")) {
        event = line.slice("event:".length).trim() as OrderStreamEventType;
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice("data:".length).trim());
      }
    }

    if (dataLines.length === 0) continue;
    const rawJson = dataLines.join("\n");
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      frames.push({ id, event, data: parsed });
    } catch {
      frames.push({ id, event, data: { raw: rawJson } });
    }
  }

  return { frames, remainder };
}

/**
 * Converts a live `OrderTrackingSsePayload` into a user-friendly Notification item.
 */
export function buildNotificationFromLivePayload(
  payload: OrderTrackingSsePayload,
): OrderNotificationItem {
  const titleByStatus: Record<OrderStatus, string> = {
    PLACED: `Order placed at ${payload.restaurantName}`,
    ACCEPTED: `${payload.restaurantName} accepted your order`,
    PREPARING: `${payload.restaurantName} is preparing your meal`,
    OUT_FOR_DELIVERY: `Order out for delivery`,
    DELIVERED: `Order delivered from ${payload.restaurantName}`,
    CANCELLED: `Order cancelled`,
  };

  return {
    id: `notif_${payload.eventId}`,
    orderId: payload.orderId,
    restaurantName: payload.restaurantName,
    status: payload.status,
    title: titleByStatus[payload.status] ?? `Order ${payload.status}`,
    message: payload.note,
    timestamp: payload.timestamp,
    read: false,
  };
}

/**
 * Pure reducer merging a live SSE order event into an existing Order History / Active Orders array.
 */
export function mergeLiveOrderUpdateIntoList(
  existing: readonly OrderView[],
  payload: OrderTrackingSsePayload,
): OrderView[] {
  if (payload.order) {
    const found = existing.some((o) => o.id === payload.orderId);
    if (found) {
      return existing.map((o) => (o.id === payload.orderId ? payload.order! : o));
    }
    return [payload.order, ...existing];
  }

  return existing.map((o) =>
    o.id === payload.orderId
      ? {
          ...o,
          status: payload.status,
          isCancellable: payload.isCancellable,
          estimatedMinutes: payload.estimatedMinutes,
        }
      : o,
  );
}

/**
 * Formats a concise conversational status message pushed directly into Genie chat.
 */
export function formatLiveOrderChatNotice(payload: OrderTrackingSsePayload): string {
  return `Live Order Update (${payload.orderId} · ${payload.restaurantName}): Status is now ${payload.stageLabel} (${payload.progressPercent}%). ${payload.note}`;
}

export interface OrderStreamCallbacks {
  onConnected?: (meta: Record<string, unknown>) => void;
  onSnapshot?: (payload: OrderTrackingSsePayload) => void;
  onStatusUpdate?: (payload: OrderTrackingSsePayload) => void;
  onHeartbeat?: (timestamp: string) => void;
  onError?: (err: Error) => void;
}

/**
 * Connects to `/api/orders/stream` or `/api/orders/:id/stream` using Fetch streaming
 * with HTTP-only session cookies and AbortController teardown.
 */
export async function connectOrderSseStream(
  options: { orderId?: string; signal: AbortSignal },
  callbacks: OrderStreamCallbacks,
): Promise<void> {
  const path = options.orderId
    ? `/api/orders/${encodeURIComponent(options.orderId)}/stream`
    : "/api/orders/stream";

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "GET",
    credentials: "include",
    headers: { Accept: "text/event-stream" },
    signal: options.signal,
  });

  if (!res.ok) {
    throw new Error(`Order SSE connection failed (${res.status})`);
  }
  if (!res.body) {
    throw new Error("Order SSE stream body unavailable.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let carry = "";

  try {
    while (!options.signal.aborted) {
      const { value, done } = await reader.read();
      if (done) break;
      carry += decoder.decode(value, { stream: true });
      const { frames, remainder } = parseOrderSseBuffer(carry);
      carry = remainder;

      for (const frame of frames) {
        if (frame.event === "connected") {
          callbacks.onConnected?.(frame.data);
        } else if (frame.event === "order-snapshot") {
          callbacks.onSnapshot?.(frame.data as unknown as OrderTrackingSsePayload);
        } else if (frame.event === "order-status") {
          callbacks.onStatusUpdate?.(frame.data as unknown as OrderTrackingSsePayload);
        } else if (frame.event === "heartbeat") {
          callbacks.onHeartbeat?.(String(frame.data.timestamp ?? new Date().toISOString()));
        } else if (frame.event === "error") {
          callbacks.onError?.(new Error(String(frame.data.message ?? "Live tracking error")));
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
