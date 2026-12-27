"use client";

import React from "react";
import { CheckCircle2, ChefHat, Clock, PackageCheck, Truck, XCircle } from "lucide-react";
import type { OrderStatus, OrderStatusEventView } from "@twiggy/contracts";

const STAGES: Array<{
  status: OrderStatus;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { status: "PLACED", title: "Order Placed", icon: Clock },
  { status: "ACCEPTED", title: "Restaurant Accepted", icon: CheckCircle2 },
  { status: "PREPARING", title: "Preparing Food", icon: ChefHat },
  { status: "OUT_FOR_DELIVERY", title: "Out for Delivery", icon: Truck },
  { status: "DELIVERED", title: "Delivered", icon: PackageCheck },
];

export function OrderTimeline({
  currentStatus,
  events,
}: {
  currentStatus: OrderStatus;
  events: OrderStatusEventView[];
}) {
  const byStatus = new Map(events.map((e) => [e.status, e]));
  const currentIdx = STAGES.findIndex((s) => s.status === currentStatus);
  const cancelled = byStatus.get("CANCELLED");

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5">
      <h3 className="text-sm font-bold text-zinc-900">Order Progress</h3>
      <ol className="mt-4 space-y-4">
        {STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const ev = byStatus.get(stage.status);
          const done = Boolean(ev) || (currentIdx !== -1 && idx <= currentIdx);
          const active = stage.status === currentStatus;
          return (
            <li key={stage.status} className="flex items-start gap-3">
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                  active
                    ? "border-[#14532D] bg-[#14532D] text-white"
                    : done
                      ? "border-emerald-200 bg-[#DCFCE7] text-[#14532D]"
                      : "border-zinc-200 bg-zinc-50 text-zinc-400"
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-sm font-semibold ${done ? "text-zinc-900" : "text-zinc-400"}`}
                  >
                    {stage.title}
                  </p>
                  {ev && (
                    <time className="text-xs text-zinc-500 tabular-nums">
                      {new Date(ev.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                  )}
                </div>
                {ev?.note && <p className="mt-0.5 text-xs text-zinc-500">{ev.note}</p>}
              </div>
            </li>
          );
        })}
        {cancelled && (
          <li className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="text-sm font-semibold text-rose-800">Order Cancelled</p>
              {cancelled.note && <p className="mt-0.5 text-xs text-rose-700">{cancelled.note}</p>}
            </div>
          </li>
        )}
      </ol>
    </div>
  );
}
