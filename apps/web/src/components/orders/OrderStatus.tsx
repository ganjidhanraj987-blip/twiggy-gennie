'use client';

import React from "react";
import { Clock } from "lucide-react";
import type { OrderStatus as OrderStatusEnum } from "@twiggy/contracts";
import { cn } from "../../lib/utils";
import { OrderStatusBadge } from "./OrderStatusBadge";

const STAGE_PROGRESS: Record<OrderStatusEnum, number> = {
  PLACED: 15,
  ACCEPTED: 35,
  PREPARING: 60,
  OUT_FOR_DELIVERY: 85,
  DELIVERED: 100,
  CANCELLED: 0,
};

export interface OrderStatusProps {
  status: OrderStatusEnum;
  progressPercent?: number;
  etaMinutes?: number;
  isCancellable?: boolean;
  className?: string;
}

/**
 * Step 9.2 — Canonical OrderStatus widget combining semantic status badge,
 * deterministic 5-stage progress bar, ETA & cancellability indicator.
 */
export function OrderStatus({
  status,
  progressPercent,
  etaMinutes,
  isCancellable,
  className,
}: OrderStatusProps) {
  const pct = Math.max(0, Math.min(100, progressPercent ?? STAGE_PROGRESS[status]));

  return (
    <div
      className={cn(
        "rounded-twiggy-md border border-slate-200 bg-white p-3.5 text-xs shadow-surface",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <OrderStatusBadge status={status} />
        <div className="flex items-center gap-2 text-[11px] text-slate-600 tabular-nums">
          {etaMinutes !== undefined && status !== "DELIVERED" && status !== "CANCELLED" && (
            <span className="inline-flex items-center gap-1 font-semibold text-twiggy-forest">
              <Clock className="h-3.5 w-3.5 text-twiggy-fresh" />
              {etaMinutes} min
            </span>
          )}
          <span className="font-mono font-semibold text-slate-700">{pct}%</span>
        </div>
      </div>

      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-twiggy-cream">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-300",
            status === "CANCELLED" ? "bg-twiggy-coral" : "bg-twiggy-forest",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>

      {isCancellable !== undefined && (
        <p className="mt-2 text-[11px] text-slate-500">
          {isCancellable
            ? "Eligible for instant cancellation (before kitchen starts preparing)."
            : status === "CANCELLED"
              ? "Order cancelled."
              : status === "DELIVERED"
                ? "Delivered successfully."
                : "Kitchen has started preparation — cancellation window closed."}
        </p>
      )}
    </div>
  );
}
