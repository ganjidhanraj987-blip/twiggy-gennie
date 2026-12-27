"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import { MapPin, Radio, Store, XCircle } from "lucide-react";
import type { OrderLifecycleProjection, OrderView } from "@twiggy/contracts";
import {
  Alert,
  AppShell,
  Breadcrumb,
  OrderLifecycleSimulatorCard,
  OrderStatus,
  OrderTimeline,
  ToastViewport,
  TwiggyCinematicLoader,
  TwiggyImage,
  WaitTimeArcade,
  connectOrderSseStream,
  type ToastMessage,
} from "../../../components";
import { useAuth } from "../../../components/auth/AuthProvider";
import { formatInr, resolveAvatar, resolveIllustration } from "../../../design-system";
import { ordersApi } from "../../../lib/api";

export default function OrderTrackingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();

  const [order, setOrder] = useState<OrderView | null>(null);
  const [lifecycle, setLifecycle] = useState<OrderLifecycleProjection | null>(null);
  const [sseState, setSseState] = useState<"connecting" | "live" | "closed">("connecting");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((t: Omit<ToastMessage, "id">) => {
    const tid = `ot_${Date.now()}`;
    setToasts((prev) => [...prev, { id: tid, ...t }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== tid)), 4000);
  }, []);

  const loadOrder = useCallback(async () => {
    setError(null);
    try {
      const res = await ordersApi.lifecycle(id);
      setOrder(res.order);
      setLifecycle(res.lifecycle);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load order details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  // Step 10.1 — Real-Time SSE Subscription to GET /api/orders/:id/stream
  useEffect(() => {
    const controller = new AbortController();
    setSseState("connecting");

    void connectOrderSseStream(
      { orderId: id, signal: controller.signal },
      {
        onConnected: () => setSseState("live"),
        onSnapshot: (snap) => {
          if (snap.order) setOrder(snap.order);
          if (snap.lifecycle) setLifecycle(snap.lifecycle);
          setLoading(false);
          if (snap.isTerminal) setSseState("closed");
        },
        onStatusUpdate: (evt) => {
          if (evt.order) setOrder(evt.order);
          if (evt.lifecycle) setLifecycle(evt.lifecycle);
          pushToast({
            variant: evt.status === "CANCELLED" ? "warning" : "success",
            title: `Order ${evt.stageLabel}`,
            description: evt.note,
          });
          if (evt.isTerminal) setSseState("closed");
        },
      },
    )
      .then(() => {
        if (!controller.signal.aborted) setSseState("closed");
      })
      .catch(() => {
        if (!controller.signal.aborted) setSseState("closed");
      });

    return () => controller.abort();
  }, [id, pushToast]);

  const handleAdvance = async () => {
    setBusy(true);
    try {
      const res = await ordersApi.simulateAdvance(id);
      setOrder(res.order);
      setLifecycle(res.lifecycle);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not advance stage.");
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      const updated = await ordersApi.cancel(id, { reason: "Cancelled from order tracking page" });
      setOrder(updated);
      await loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Order cannot be cancelled.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell activePath="/orders" userName={user?.name ?? null}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Orders", href: "/orders" },
              { label: id },
            ]}
          />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-twiggy-mint px-3 py-1 text-[11px] font-semibold text-twiggy-forest">
            <Radio
              className={`h-3.5 w-3.5 ${sseState === "live" ? "text-twiggy-fresh animate-twiggy-pulse-subtle" : "text-slate-400"}`}
            />
            {sseState === "live"
              ? "Live SSE Updates Connected"
              : sseState === "connecting"
                ? "Connecting to live stream..."
                : "Order Stream Completed"}
          </span>
        </div>

        {error && (
          <Alert variant="danger" title="Order tracking notice">
            {error}
          </Alert>
        )}

        {loading || !order ? (
          <TwiggyCinematicLoader
            compact
            title="Connecting to live order stream"
            subtitle="Syncing kitchen status, rider ETA, and real-time SSE timeline..."
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <div className="rounded-card border border-slate-200 bg-white p-6 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-slate-500">Order {order.id}</p>
                    <h1 className="mt-1 flex items-center gap-2 text-xl font-bold text-twiggy-charcoal">
                      <Store className="h-5 w-5 text-twiggy-forest" />
                      {order.restaurant.name}
                    </h1>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-twiggy-fresh" />
                      {order.deliveryAddress}
                    </p>
                  </div>

                  {order.isCancellable && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCancel}
                      className="inline-flex items-center gap-1.5 rounded-twiggy-sm border border-rose-200 bg-twiggy-coral-surface px-3.5 py-2 text-xs font-semibold text-twiggy-coral hover:bg-rose-100 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel Order
                    </button>
                  )}
                </div>

                <div className="mt-4">
                  {/* Shuvon Khan Inspired Delivery Route Banner + Partner Card */}
                  <div className="overflow-hidden rounded-twiggy-xl border border-slate-200 bg-white shadow-card">
                    <div className="grid items-center gap-4 p-5 sm:grid-cols-12">
                      <div className="sm:col-span-7">
                        <TwiggyImage
                          visual={resolveIllustration("delivery-route")}
                          className="h-32 w-full rounded-twiggy-md"
                        />
                      </div>
                      <div className="flex items-center gap-3.5 rounded-twiggy-md bg-twiggy-navy p-4 text-white sm:col-span-5">
                        <TwiggyImage
                          visual={resolveAvatar("delivery-partner")}
                          className="h-12 w-12 shrink-0 rounded-full border border-white/20"
                        />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-orange-300">
                            Twiggy Dispatch
                          </p>
                          <p className="truncate text-sm font-bold">{order.restaurant.name}</p>
                          <p className="mt-0.5 text-xs text-slate-300 tabular-nums">
                            Est. {order.estimatedMinutes} min · {order.status.replace(/_/g, " ")}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <OrderStatus
                    status={order.status}
                    progressPercent={lifecycle?.progressPercent}
                    etaMinutes={order.estimatedMinutes}
                    isCancellable={order.isCancellable}
                  />
                </div>
              </div>

              <OrderTimeline currentStatus={order.status} events={order.statusEvents} />

              {order.status !== "DELIVERED" && order.status !== "CANCELLED" && (
                <WaitTimeArcade
                  contextLabel={`While ${order.restaurant.name} prepares your order (Est. ${order.estimatedMinutes} min)`}
                />
              )}
            </div>

            <div id="details" className="space-y-5 lg:col-span-5">
              {lifecycle && (
                <OrderLifecycleSimulatorCard
                  lifecycle={lifecycle}
                  advancing={busy}
                  onAdvanceNext={() => void handleAdvance()}
                  onCancel={order.isCancellable ? () => void handleCancel() : undefined}
                />
              )}

              <section className="rounded-card border border-slate-200 bg-white p-5 shadow-card">
                <h2 className="text-sm font-bold text-twiggy-charcoal">Immutable Order Snapshot</h2>
                <ul className="mt-3 divide-y divide-slate-100 text-xs tabular-nums">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between py-2">
                      <span>
                        <strong>{item.quantity}×</strong> {item.dishName}
                      </span>
                      <span className="font-semibold">{formatInr(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
                <dl className="mt-3 space-y-1.5 border-t border-slate-200 pt-3 text-xs tabular-nums">
                  <div className="flex justify-between text-slate-600">
                    <dt>Subtotal</dt>
                    <dd>{formatInr(order.subtotal)}</dd>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <dt>Delivery Fee</dt>
                    <dd>{order.deliveryFee === 0 ? "FREE" : formatInr(order.deliveryFee)}</dd>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <dt>GST</dt>
                    <dd>{formatInr(order.taxAmount)}</dd>
                  </div>
                  <div className="flex justify-between pt-2 text-sm font-bold text-twiggy-charcoal">
                    <dt>Total Paid</dt>
                    <dd>{formatInr(order.total)}</dd>
                  </div>
                </dl>
              </section>
            </div>
          </div>
        )}
      </div>

      <ToastViewport
        toasts={toasts}
        onDismiss={(tid) => setToasts((prev) => prev.filter((x) => x.id !== tid))}
      />
    </AppShell>
  );
}
