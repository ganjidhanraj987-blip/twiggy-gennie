'use client';

import React from "react";
import { ChevronRight, Receipt, XCircle } from "lucide-react";
import type { OrderView } from "@twiggy/contracts";
import { OrderStatusBadge } from "./OrderStatusBadge";

export function OrderHistoryList({
  orders,
  onSelectOrder,
  onCancelOrder,
}: {
  orders: OrderView[];
  onSelectOrder: (orderId: string) => void;
  onCancelOrder?: (orderId: string) => void;
}) {
  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-200 bg-[#FAF8F5] p-10 text-center">
        <Receipt className="mx-auto h-8 w-8 text-zinc-400" />
        <p className="mt-3 text-sm font-semibold text-zinc-900">No orders yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {orders.map((order) => (
        <article key={order.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-zinc-900">{order.restaurant.name}</h3>
                <OrderStatusBadge status={order.status} />
              </div>
              <p className="mt-1 text-xs text-zinc-500 tabular-nums">
                {order.id} · {new Date(order.placedAt).toLocaleString()}
              </p>
            </div>
            <p className="text-sm font-bold text-zinc-900 tabular-nums">₹{order.total}</p>
          </div>
          <p className="mt-2 truncate text-xs text-zinc-600">
            {order.items.map((it) => `${it.quantity}× ${it.dishName}`).join(", ")}
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3">
            {order.isCancellable && onCancelOrder ? (
              <button
                type="button"
                onClick={() => onCancelOrder(order.id)}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel Order
              </button>
            ) : (
              <span className="text-xs text-zinc-400">{order.items.length} dish(es)</span>
            )}
            <button
              type="button"
              onClick={() => onSelectOrder(order.id)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline"
            >
              Track & Details
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
