import {
  ORDER_STAGE_METADATA,
  TERMINAL_ORDER_STATUSES,
  type OrderLifecycleProjection,
  type OrderNotificationItem,
  type OrderStatus,
  type OrderStreamEventType,
  type OrderTrackingSsePayload,
  type OrderView,
} from "@twiggy/contracts";
import {
  computeOrderLifecycleProjection,
  resolveOrderSimulatorConfig,
} from "./orderLifecycleSimulator";

export type OrderEventListener = (payload: OrderTrackingSsePayload) => void;

/**
 * Formats a typed Server-Sent Events (SSE) wire frame for `/api/orders/stream`
 * and `/api/orders/:id/stream`.
 */
export function formatOrderSseFrame(
  event: OrderStreamEventType,
  data: Record<string, unknown>,
  eventId?: string,
): string {
  const lines: string[] = [];
  if (eventId) lines.push(`id: ${eventId}`);
  lines.push(`event: ${event}`);
  lines.push(`data: ${JSON.stringify(data)}`);
  return `${lines.join("\n")}\n\n`;
}

/**
 * Builds a structured notification item from a live order status payload.
 */
export function buildOrderNotificationItem(
  payload: OrderTrackingSsePayload,
): OrderNotificationItem {
  const titleMap: Record<OrderStatus, string> = {
    PLACED: `Order placed at ${payload.restaurantName}`,
    ACCEPTED: `${payload.restaurantName} accepted your order`,
    PREPARING: `${payload.restaurantName} is preparing your food`,
    OUT_FOR_DELIVERY: `Your order is out for delivery`,
    DELIVERED: `Order delivered from ${payload.restaurantName}`,
    CANCELLED: `Order cancelled`,
  };

  return {
    id: `notif_${payload.eventId}`,
    orderId: payload.orderId,
    restaurantName: payload.restaurantName,
    status: payload.status,
    title: titleMap[payload.status] ?? `Order ${payload.status}`,
    message: payload.note,
    timestamp: payload.timestamp,
    read: false,
  };
}

/**
 * Constructs a canonical `OrderTrackingSsePayload` from an authoritative `OrderView`.
 */
export function buildOrderTrackingSsePayload(params: {
  order: OrderView;
  previousStatus?: OrderStatus | null;
  source?: string;
  note?: string;
  lifecycle?: OrderLifecycleProjection;
  now?: Date;
}): OrderTrackingSsePayload {
  const now = params.now ?? new Date();
  const order = params.order;
  const latestEvent = order.statusEvents[order.statusEvents.length - 1];
  const lifecycle =
    params.lifecycle ??
    computeOrderLifecycleProjection({
      orderId: order.id,
      placedAt: new Date(order.placedAt),
      currentStatus: order.status,
      events: order.statusEvents,
      now,
      config: resolveOrderSimulatorConfig(),
    });

  const stageMeta = ORDER_STAGE_METADATA[order.status];
  const timestamp = latestEvent?.timestamp ?? now.toISOString();
  const eventId = `oe_${order.id}_${order.status}_${Date.parse(timestamp) || now.getTime()}`;

  return {
    eventId,
    orderId: order.id,
    userId: order.userId,
    restaurantName: order.restaurant.name,
    previousStatus: params.previousStatus ?? null,
    status: order.status,
    stageLabel: stageMeta.label,
    progressPercent: lifecycle.progressPercent,
    estimatedMinutes: order.estimatedMinutes,
    isCancellable: order.isCancellable,
    isTerminal: (TERMINAL_ORDER_STATUSES as readonly string[]).includes(order.status),
    note: params.note ?? latestEvent?.note ?? stageMeta.description,
    source: params.source ?? latestEvent?.source ?? "simulator",
    timestamp,
    order,
    lifecycle,
  };
}

/**
 * Step 10.1 — Strictly User-Scoped Real-Time Order Event Bus.
 * Guarantees User A's SSE listeners NEVER receive User B's order status updates.
 */
export class OrderLifecycleEventBus {
  private readonly userListeners = new Map<string, Set<OrderEventListener>>();

  public subscribeUser(
    userId: string,
    listener: OrderEventListener,
    orderIdFilter?: string,
  ): () => void {
    const wrapped: OrderEventListener = (payload) => {
      // Double defense-in-depth user ownership guard
      if (payload.userId !== userId) return;
      if (orderIdFilter && payload.orderId !== orderIdFilter) return;
      listener(payload);
    };

    let bucket = this.userListeners.get(userId);
    if (!bucket) {
      bucket = new Set();
      this.userListeners.set(userId, bucket);
    }
    bucket.add(wrapped);

    return () => {
      const current = this.userListeners.get(userId);
      if (!current) return;
      current.delete(wrapped);
      if (current.size === 0) {
        this.userListeners.delete(userId);
      }
    };
  }

  public publishOrderUpdate(params: {
    order: OrderView;
    previousStatus?: OrderStatus | null;
    source?: string;
    note?: string;
    lifecycle?: OrderLifecycleProjection;
  }): OrderTrackingSsePayload {
    const payload = buildOrderTrackingSsePayload(params);
    const listeners = this.userListeners.get(payload.userId);
    if (listeners && listeners.size > 0) {
      for (const listener of [...listeners]) {
        try {
          listener(payload);
        } catch {
          // Never allow a disconnected client callback to break commerce mutations
        }
      }
    }
    return payload;
  }

  public getSubscriberCount(userId?: string): number {
    if (userId) {
      return this.userListeners.get(userId)?.size ?? 0;
    }
    let total = 0;
    for (const set of this.userListeners.values()) total += set.size;
    return total;
  }

  public clear(): void {
    this.userListeners.clear();
  }
}

export const liveOrderEventBus = new OrderLifecycleEventBus();
