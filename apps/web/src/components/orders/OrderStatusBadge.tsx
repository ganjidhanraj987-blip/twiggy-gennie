"use client";

import React from "react";
import type { OrderStatus } from "@twiggy/contracts";

const STYLES: Record<OrderStatus, { label: string; cls: string }> = {
  PLACED: { label: "Placed", cls: "bg-sky-50 text-sky-800 border-sky-200" },
  ACCEPTED: { label: "Accepted", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  PREPARING: { label: "Preparing", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  OUT_FOR_DELIVERY: {
    label: "Out for Delivery",
    cls: "bg-violet-50 text-violet-800 border-violet-200",
  },
  DELIVERED: { label: "Delivered", cls: "bg-[#DCFCE7] text-[#14532D] border-emerald-300" },
  CANCELLED: { label: "Cancelled", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const s = STYLES[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}
    >
      {s.label}
    </span>
  );
}
