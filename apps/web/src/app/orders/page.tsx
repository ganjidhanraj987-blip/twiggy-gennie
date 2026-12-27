"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Headphones,
  MapPin,
  Package,
  Radio,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import type { OrderView } from "@twiggy/contracts";
import {
  Alert,
  AppShell,
  Breadcrumb,
  OrderStatusBadge,
  Tabs,
  TwiggyImage,
  WaitTimeArcade,
  mergeLiveOrderUpdateIntoList,
  useLiveOrderTracking,
} from "../../components";
import { useAuth } from "../../components/auth/AuthProvider";
import { formatInr, resolveDishImage, resolveIllustration } from "../../design-system";
import { ordersApi } from "../../lib/api";

type OrderFilterTab = "all" | "ongoing" | "completed" | "cancelled";

export default function OrdersPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { connectionState, subscribeToUpdates } = useLiveOrderTracking();
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [tab, setTab] = useState<OrderFilterTab>("all");
  const [sortBy, setSortBy] = useState<"newest" | "highest">("newest");
  const [trackOrderId, setTrackOrderId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const emptyOrdersIllustration = resolveIllustration("empty-orders");

  useEffect(() => {
    ordersApi
      .list({ page: 1, limit: 30 })
      .then((res) => setOrders(res.orders))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load orders."))
      .finally(() => setLoading(false));
  }, []);

  // Step 10.1 — Real-Time SSE Subscription updating Active Orders & Order History live
  useEffect(() => {
    return subscribeToUpdates((payload) => {
      setOrders((prev) => mergeLiveOrderUpdateIntoList(prev, payload));
    });
  }, [subscribeToUpdates]);

  const ongoingOrders = orders.filter((o) => o.status !== "DELIVERED" && o.status !== "CANCELLED");
  const completedOrders = orders.filter((o) => o.status === "DELIVERED");
  const cancelledOrders = orders.filter((o) => o.status === "CANCELLED");

  const filtered = (
    tab === "all"
      ? orders
      : tab === "ongoing"
        ? ongoingOrders
        : tab === "completed"
          ? completedOrders
          : cancelledOrders
  ).slice();

  if (sortBy === "highest") {
    filtered.sort((a, b) => b.total - a.total);
  }

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackOrderId.trim()) return;
    router.push(`/orders/${encodeURIComponent(trackOrderId.trim())}`);
  };

  return (
    <AppShell activePath="/orders" userName={user?.name ?? null}>
      <div className="space-y-6">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "My Orders" }]} />

        {/* NutriBite Inspired Header + Live SSE Status Pill */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-twiggy-xl border border-slate-200 bg-white p-5 shadow-card">
          <div>
            <h1 className="text-2xl font-extrabold text-twiggy-charcoal">My Orders</h1>
            <p className="mt-0.5 text-xs text-slate-600">
              Track active deliveries in real time, reorder past favourites, and inspect immutable
              receipts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                connectionState === "connected"
                  ? "bg-twiggy-mint text-twiggy-forest"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              {connectionState === "connected" ? "Live SSE Connected" : "Syncing Live Updates"}
            </span>
            <select
              aria-label="Sort orders"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "newest" | "highest")}
              className="rounded-twiggy-sm border border-slate-200 bg-twiggy-cream px-3 py-1.5 text-xs font-semibold text-twiggy-charcoal"
            >
              <option value="newest">Sort by: Newest</option>
              <option value="highest">Sort by: Highest Total</option>
            </select>
          </div>
        </header>

        {error && (
          <Alert variant="danger" title="Orders Error">
            {error}
          </Alert>
        )}

        {/* NutriBite 2-Column Layout: Left Orders List + Right Summary & Track Lookup */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <Tabs
              activeId={tab}
              onChange={setTab}
              tabs={[
                { id: "all", label: "All Orders", badge: orders.length },
                { id: "ongoing", label: "Ongoing", badge: ongoingOrders.length },
                { id: "completed", label: "Completed", badge: completedOrders.length },
                { id: "cancelled", label: "Cancelled", badge: cancelledOrders.length },
              ]}
            />

            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-32 animate-pulse rounded-card border border-slate-200 bg-white"
                  />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <section className="flex flex-col items-center rounded-twiggy-xl border border-slate-200 bg-white px-6 py-10 text-center shadow-card">
                <TwiggyImage
                  visual={emptyOrdersIllustration}
                  className="h-36 w-52 rounded-twiggy-md"
                />
                <h2 className="mt-3 text-base font-bold text-twiggy-charcoal">
                  No orders in this tab yet
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Place an order through Genie AI or browse our 120 verified partner kitchens.
                </p>
                <Link
                  href="/genie"
                  className="mt-4 rounded-twiggy-sm bg-twiggy-orange px-4 py-2 text-xs font-bold text-white hover:bg-twiggy-orange-hover"
                >
                  Order with Genie AI
                </Link>
              </section>
            ) : (
              <div className="space-y-3.5">
                {filtered.map((order) => {
                  const leadDish = order.items[0]?.dishName ?? order.restaurant.name;
                  const visual = resolveDishImage(leadDish);
                  return (
                    <article
                      key={order.id}
                      className="flex flex-col gap-4 rounded-card border border-slate-200 bg-white p-4 shadow-card transition hover:border-twiggy-orange/40 sm:flex-row sm:items-center"
                    >
                      {/* Circular Dish Photo (NutriBite Style) */}
                      <TwiggyImage
                        visual={visual}
                        fill
                        sizes="88px"
                        className="h-20 w-20 shrink-0 rounded-full border-2 border-twiggy-cream shadow-surface"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-twiggy-charcoal">
                              Order #{order.id.slice(0, 10)}
                            </span>
                            <OrderStatusBadge status={order.status} />
                          </div>
                          <span className="text-base font-extrabold text-twiggy-charcoal tabular-nums">
                            {formatInr(order.total)}
                          </span>
                        </div>

                        <p className="mt-1 text-sm font-bold text-twiggy-charcoal">
                          {order.restaurant.name}
                        </p>

                        <p className="mt-0.5 truncate text-xs text-slate-600">
                          {order.items.map((it) => `${it.quantity}× ${it.dishName}`).join(" · ")}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin
                              className="h-3.5 w-3.5 shrink-0 text-twiggy-orange"
                              aria-hidden="true"
                            />
                            <span className="truncate">{order.deliveryAddress}</span>
                          </span>

                          <div className="flex items-center gap-2">
                            <Link
                              href={`/restaurants/${order.restaurant.id}`}
                              className="inline-flex items-center gap-1 rounded-twiggy-sm border border-orange-200 bg-twiggy-orange-surface px-2.5 py-1 text-[11px] font-bold text-twiggy-orange transition hover:bg-orange-100"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              Order Again
                            </Link>
                            <Link
                              href={`/orders/${order.id}`}
                              className="inline-flex items-center gap-1 rounded-twiggy-sm bg-twiggy-navy px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-slate-800"
                            >
                              View Details →
                            </Link>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Sidebar: NutriBite Order Summary KPIs + Track Your Order Box */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-card border border-slate-200 bg-white p-5 shadow-card">
              <h2 className="text-sm font-bold text-twiggy-charcoal">Order Summary</h2>
              <dl className="mt-3 space-y-2.5 text-xs tabular-nums">
                <div className="flex items-center justify-between rounded-twiggy-sm bg-twiggy-cream/70 px-3 py-2">
                  <dt className="inline-flex items-center gap-2 font-medium text-slate-600">
                    <Package className="h-4 w-4 text-twiggy-orange" aria-hidden="true" />
                    Total Orders
                  </dt>
                  <dd className="font-extrabold text-twiggy-charcoal">{orders.length}</dd>
                </div>
                <div className="flex items-center justify-between rounded-twiggy-sm bg-amber-50/70 px-3 py-2">
                  <dt className="inline-flex items-center gap-2 font-medium text-slate-600">
                    <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    Ongoing Orders
                  </dt>
                  <dd className="font-extrabold text-amber-700">{ongoingOrders.length}</dd>
                </div>
                <div className="flex items-center justify-between rounded-twiggy-sm bg-twiggy-mint/50 px-3 py-2">
                  <dt className="inline-flex items-center gap-2 font-medium text-slate-600">
                    <CheckCircle2 className="h-4 w-4 text-twiggy-fresh" aria-hidden="true" />
                    Completed Orders
                  </dt>
                  <dd className="font-extrabold text-twiggy-forest">{completedOrders.length}</dd>
                </div>
                <div className="flex items-center justify-between rounded-twiggy-sm bg-rose-50/70 px-3 py-2">
                  <dt className="inline-flex items-center gap-2 font-medium text-slate-600">
                    <XCircle className="h-4 w-4 text-twiggy-coral" aria-hidden="true" />
                    Cancelled Orders
                  </dt>
                  <dd className="font-extrabold text-twiggy-coral">{cancelledOrders.length}</dd>
                </div>
              </dl>
            </div>

            <form
              onSubmit={handleTrackSubmit}
              className="rounded-card border border-slate-200 bg-white p-5 shadow-card"
            >
              <h2 className="text-sm font-bold text-twiggy-charcoal">Track Your Order</h2>
              <p className="mt-1 text-xs text-slate-500">
                Enter your Twiggy Order ID to jump directly to live SSE tracking.
              </p>
              <div className="mt-3 flex items-center gap-2 rounded-twiggy-sm border border-slate-200 bg-twiggy-cream px-3 py-2">
                <Search className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <input
                  type="text"
                  value={trackOrderId}
                  onChange={(e) => setTrackOrderId(e.target.value)}
                  placeholder="Enter Order ID (e.g. ord_...)"
                  className="w-full bg-transparent text-xs text-twiggy-charcoal focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="mt-3 w-full rounded-twiggy-sm bg-twiggy-orange py-2.5 text-xs font-bold text-white transition hover:bg-twiggy-orange-hover"
              >
                Track Order
              </button>
            </form>

            <div className="rounded-card border border-slate-200 bg-twiggy-cream p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-twiggy-charcoal">
                <Headphones className="h-4 w-4 text-twiggy-forest" aria-hidden="true" />
                Need Help With an Order?
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Ask Genie AI to check status or cancel an eligible order in natural language.
              </p>
              <Link
                href="/genie"
                className="mt-3 inline-flex w-full items-center justify-center rounded-twiggy-sm border border-slate-300 bg-white py-2 text-xs font-bold text-twiggy-charcoal transition hover:border-twiggy-orange"
              >
                Ask Genie Support
              </Link>
            </div>
            <WaitTimeArcade contextLabel="Play Chef's Catch or Spice IQ Trivia while waiting for deliveries" />
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
