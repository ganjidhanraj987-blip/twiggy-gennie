import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildOrderNotificationItem,
  buildOrderTrackingSsePayload,
  formatOrderSseFrame,
  OrderLifecycleEventBus,
} from "@twiggy/commerce";
import {
  OrderNotificationItemSchema,
  OrderTrackingSsePayloadSchema,
  type OrderTrackingSsePayload,
  type OrderView,
} from "@twiggy/contracts";
import {
  buildNotificationFromLivePayload,
  formatLiveOrderChatNotice,
  mergeLiveOrderUpdateIntoList,
  parseOrderSseBuffer,
} from "../../apps/web/src/components/realtime/orderSseClient";

describe("Phase 10 · Step 10.1 — Real-Time SSE Live Order Tracking", () => {
  const makeOrder = (overrides: Partial<OrderView> = {}): OrderView => ({
    id: "ord_live_101",
    userId: "user_A",
    confirmationId: "conf_101",
    status: "PREPARING",
    isCancellable: false,
    restaurant: { id: "R001", name: "Spice House", city: "Hyderabad" },
    subtotal: 260,
    deliveryFee: 30,
    taxAmount: 13,
    total: 303,
    estimatedMinutes: 24,
    deliveryAddress: "Banjara Hills, Hyderabad",
    placedAt: "2026-12-24T08:00:00.000Z",
    cancelledAt: null,
    cancelReason: null,
    items: [],
    statusEvents: [
      {
        id: "e1",
        status: "PLACED",
        timestamp: "2026-12-24T08:00:00.000Z",
        source: "checkout",
        note: "Order placed",
      },
      {
        id: "e2",
        status: "ACCEPTED",
        timestamp: "2026-12-24T08:00:15.000Z",
        source: "simulator",
        note: "Accepted",
      },
      {
        id: "e3",
        status: "PREPARING",
        timestamp: "2026-12-24T08:00:45.000Z",
        source: "simulator",
        note: "Kitchen is preparing your meal",
      },
    ],
    ...overrides,
  });

  it("enforces strict per-user isolation & optional orderId filtering on OrderLifecycleEventBus", () => {
    const bus = new OrderLifecycleEventBus();
    const userAEvents: OrderTrackingSsePayload[] = [];
    const userBEvents: OrderTrackingSsePayload[] = [];
    const singleOrderEvents: OrderTrackingSsePayload[] = [];

    const unsubA = bus.subscribeUser("user_A", (evt) => userAEvents.push(evt));
    const unsubB = bus.subscribeUser("user_B", (evt) => userBEvents.push(evt));
    const unsubSingle = bus.subscribeUser(
      "user_A",
      (evt) => singleOrderEvents.push(evt),
      "ord_live_101",
    );

    expect(bus.getSubscriberCount("user_A")).toBe(2);
    expect(bus.getSubscriberCount("user_B")).toBe(1);

    // Publish User A's order -> User B MUST receive 0 events!
    const publishedA = OrderTrackingSsePayloadSchema.parse(
      bus.publishOrderUpdate({
        order: makeOrder({ id: "ord_live_101", userId: "user_A", status: "PREPARING" }),
      }),
    );
    expect(publishedA.progressPercent).toBe(60);
    expect(userAEvents).toHaveLength(1);
    expect(singleOrderEvents).toHaveLength(1);
    expect(userBEvents).toHaveLength(0);

    // Publish second order for User A -> singleOrderEvents stays at 1 while userAEvents grows to 2
    bus.publishOrderUpdate({
      order: makeOrder({ id: "ord_live_102", userId: "user_A", status: "ACCEPTED" }),
    });
    expect(userAEvents).toHaveLength(2);
    expect(singleOrderEvents).toHaveLength(1);
    expect(userBEvents).toHaveLength(0);

    // Cleanup removes listeners completely
    unsubA();
    unsubB();
    unsubSingle();
    expect(bus.getSubscriberCount()).toBe(0);
  });

  it("formats SSE wire frames and parses fragmented chunks cleanly end-to-end", () => {
    const payload = buildOrderTrackingSsePayload({
      order: makeOrder({ status: "OUT_FOR_DELIVERY" }),
    });
    const frame1 = formatOrderSseFrame("connected", { scope: "order", orderId: payload.orderId });
    const frame2 = formatOrderSseFrame(
      "order-status",
      payload as unknown as Record<string, unknown>,
      payload.eventId,
    );
    const frame3 = formatOrderSseFrame("heartbeat", { timestamp: "2026-12-24T08:05:00.000Z" });

    const combined = frame1 + frame2 + frame3;
    const splitAt = Math.floor(combined.length / 2);
    const r1 = parseOrderSseBuffer(combined.slice(0, splitAt));
    const r2 = parseOrderSseBuffer(r1.remainder + combined.slice(splitAt));

    const frames = [...r1.frames, ...r2.frames];
    expect(r2.remainder).toBe("");
    expect(frames.map((f) => f.event)).toEqual(["connected", "order-status", "heartbeat"]);
    expect(frames[1]?.id).toBe(payload.eventId);
    expect(frames[1]?.data.status).toBe("OUT_FOR_DELIVERY");
  });

  it("builds notifications, formats Genie chat notices & updates Order History list live (moving delivered orders)", () => {
    const initialList: OrderView[] = [
      makeOrder({ id: "ord_live_101", status: "OUT_FOR_DELIVERY" }),
    ];
    const deliveredOrder = makeOrder({
      id: "ord_live_101",
      status: "DELIVERED",
      isCancellable: false,
    });
    const deliveredPayload = buildOrderTrackingSsePayload({ order: deliveredOrder });

    // Backend & frontend notification builders produce valid OrderNotificationItem
    const backendNotif = OrderNotificationItemSchema.parse(
      buildOrderNotificationItem(deliveredPayload),
    );
    const webNotif = OrderNotificationItemSchema.parse(
      buildNotificationFromLivePayload(deliveredPayload),
    );
    expect(backendNotif.status).toBe("DELIVERED");
    expect(webNotif.title).toContain("Order delivered");
    expect(webNotif.read).toBe(false);

    // Genie chat notice includes orderId, restaurant, stage & 100% progress
    const chatNotice = formatLiveOrderChatNotice(deliveredPayload);
    expect(chatNotice).toContain("ord_live_101");
    expect(chatNotice).toContain("Spice House");
    expect(chatNotice).toContain("100%");

    // Order History reducer transitions order live from OUT_FOR_DELIVERY -> DELIVERED
    const updatedList = mergeLiveOrderUpdateIntoList(initialList, deliveredPayload);
    expect(updatedList).toHaveLength(1);
    expect(updatedList[0]?.status).toBe("DELIVERED");
    expect(
      updatedList.filter((o) => o.status !== "DELIVERED" && o.status !== "CANCELLED"),
    ).toHaveLength(0);
  });

  it("verifies all 4 roadmap surfaces (Active Order, Genie Chat, Order History, Notification Bell) are wired to live SSE", () => {
    const activePage = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/app/orders/[id]/page.tsx"),
      "utf-8",
    );
    const genieWs = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/genie/GenieWorkspace.tsx"),
      "utf-8",
    );
    const historyPage = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/app/orders/page.tsx"),
      "utf-8",
    );
    const header = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/layout/Header.tsx"),
      "utf-8",
    );
    const layout = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/app/layout.tsx"),
      "utf-8",
    );

    expect(activePage).toContain("connectOrderSseStream");
    expect(genieWs).toContain("useLiveOrderTracking");
    expect(genieWs).toContain("formatLiveOrderChatNotice");
    expect(historyPage).toContain("mergeLiveOrderUpdateIntoList");
    expect(header).toContain("<NotificationBell />");
    expect(layout).toContain("<LiveOrderTrackingProvider>");
  });
});
