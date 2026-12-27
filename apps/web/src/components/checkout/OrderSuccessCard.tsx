'use client';

import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, MapPin, Sparkles, Store } from "lucide-react";
import type { OrderView } from "@twiggy/contracts";
import { formatEtaMinutes, formatInr } from "../../design-system";
import { OrderStatus } from "../orders/OrderStatus";

/**
 * Step 9.6 — Stage 7 Order Success Receipt grounded in the immutable server `OrderView`.
 */
export function OrderSuccessCard({ order }: { order: OrderView }) {
  return (
    <section className="space-y-5 rounded-twiggy-xl border border-emerald-200 bg-white p-6 shadow-card sm:p-8 animate-twiggy-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-twiggy-mint text-twiggy-forest">
            <CheckCircle2 className="h-6 w-6 text-twiggy-fresh" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-twiggy-fresh">
              Order Placed & Confirmed
            </p>
            <h1 className="mt-0.5 text-2xl font-bold text-twiggy-charcoal">
              Order {order.id}
            </h1>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
              Locked via Confirmation {order.confirmationId}
            </p>
          </div>
        </div>

        <div className="rounded-twiggy-md bg-twiggy-cream px-4 py-2.5 text-right tabular-nums">
          <p className="text-[11px] text-slate-500">Estimated Delivery</p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-base font-bold text-twiggy-forest">
            <Clock className="h-4 w-4 text-twiggy-fresh" />
            {formatEtaMinutes(order.estimatedMinutes)}
          </p>
        </div>
      </div>

      <OrderStatus
        status={order.status}
        etaMinutes={order.estimatedMinutes}
        isCancellable={order.isCancellable}
      />

      <div className="grid gap-3 rounded-twiggy-md bg-twiggy-cream p-4 text-xs sm:grid-cols-2">
        <div className="flex items-start gap-2">
          <Store className="mt-0.5 h-4 w-4 text-twiggy-forest" />
          <div>
            <p className="text-[11px] text-slate-500">Restaurant</p>
            <p className="font-bold text-twiggy-charcoal">
              {order.restaurant.name} ({order.restaurant.city})
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 text-twiggy-forest" />
          <div>
            <p className="text-[11px] text-slate-500">Delivering To</p>
            <p className="font-bold text-twiggy-charcoal">{order.deliveryAddress}</p>
          </div>
        </div>
      </div>

      {/* Immutable Price Snapshot */}
      <div className="rounded-twiggy-md border border-slate-200 p-4">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
          Immutable Order Snapshot
        </h2>
        <ul className="mt-2.5 divide-y divide-slate-100 text-xs tabular-nums">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between py-2">
              <span>
                <strong>{item.quantity}×</strong> {item.dishName}{" "}
                <span className="text-slate-500">({formatInr(item.unitPrice)} each)</span>
              </span>
              <span className="font-semibold text-twiggy-charcoal">
                {formatInr(item.lineTotal)}
              </span>
            </li>
          ))}
        </ul>

        <dl className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-xs tabular-nums">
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
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href={`/orders/${order.id}`}
          className="inline-flex items-center gap-2 rounded-twiggy-sm bg-twiggy-forest px-5 py-2.5 text-xs font-semibold text-white shadow-surface hover:bg-twiggy-forest-hover"
        >
          Track Order Live
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <Link
          href="/genie"
          className="inline-flex items-center gap-1.5 rounded-twiggy-sm border border-emerald-200 bg-twiggy-cream px-4 py-2.5 text-xs font-semibold text-twiggy-forest hover:bg-twiggy-mint"
        >
          <Sparkles className="h-3.5 w-3.5 text-twiggy-fresh" />
          Back to Genie Workspace
        </Link>
      </div>
    </section>
  );
}
