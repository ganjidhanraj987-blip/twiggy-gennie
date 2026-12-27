"use client";

import React from "react";
import {
  CheckCircle2,
  ChefHat,
  Clock,
  FastForward,
  PackageCheck,
  ShieldCheck,
  Truck,
  XCircle,
} from "lucide-react";
import type { OrderLifecycleProjection, OrderStatus } from "@twiggy/contracts";
import { OrderStatusBadge } from "./OrderStatusBadge";

const STAGE_ICONS: Record<OrderStatus, React.ComponentType<{ className?: string }>> = {
  PLACED: Clock,
  ACCEPTED: CheckCircle2,
  PREPARING: ChefHat,
  OUT_FOR_DELIVERY: Truck,
  DELIVERED: PackageCheck,
  CANCELLED: XCircle,
};

/**
 * Step 6.7 — Live Deterministic Order Lifecycle Simulator Card.
 * Renders all 5 stages (PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED),
 * progress bar, countdown to next transition, cancellation-window status, and optional
 * deterministic step-advance control for demos & QA.
 */
export function OrderLifecycleSimulatorCard({
  lifecycle,
  advancing = false,
  onAdvanceNext,
  onCancel,
}: {
  lifecycle: OrderLifecycleProjection;
  advancing?: boolean;
  onAdvanceNext?: () => void;
  onCancel?: () => void;
}) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#14532D]">
            <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
            Deterministic Lifecycle Tracker
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
            Order {lifecycle.orderId} · {lifecycle.progressPercent}% complete
          </p>
        </div>
        <OrderStatusBadge status={lifecycle.currentStatus} />
      </div>

      {/* Progress Bar */}
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-100">
        <div
          className={
            lifecycle.currentStatus === "CANCELLED"
              ? "h-full rounded-full bg-rose-500 transition-all"
              : "h-full rounded-full bg-[#16A34A] transition-all"
          }
          style={{ width: `${lifecycle.progressPercent}%` }}
        />
      </div>

      {/* Next Stage & Cancellation Window Notice */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-[#FAF8F5] px-3 py-2 text-xs">
        <span className="text-zinc-700 tabular-nums">
          {lifecycle.nextStatus ? (
            <>
              Next stage: <strong>{lifecycle.nextStatus}</strong> in{" "}
              <strong>{lifecycle.secondsUntilNextTransition ?? 0}s</strong>
            </>
          ) : (
            <strong>Lifecycle complete ({lifecycle.currentStatus})</strong>
          )}
        </span>
        <span
          className={
            lifecycle.isCancellable ? "font-semibold text-[#14532D]" : "font-medium text-zinc-500"
          }
        >
          {lifecycle.isCancellable
            ? "Cancellation window open (PLACED / ACCEPTED)"
            : "Cancellation window closed"}
        </span>
      </div>

      {/* 5-Stage Schedule */}
      <ol className="mt-4 space-y-3">
        {lifecycle.schedule.map((stage) => {
          const Icon = STAGE_ICONS[stage.status];
          const isCurrent = stage.state === "CURRENT";
          const isDone = stage.state === "COMPLETED";
          return (
            <li key={stage.status} className="flex items-start gap-3">
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                  isCurrent
                    ? "border-[#14532D] bg-[#14532D] text-white"
                    : isDone
                      ? "border-emerald-200 bg-[#DCFCE7] text-[#14532D]"
                      : "border-zinc-200 bg-zinc-50 text-zinc-400"
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-sm font-semibold ${isDone || isCurrent ? "text-zinc-900" : "text-zinc-400"}`}
                  >
                    {stage.label}
                  </p>
                  <time className="text-xs text-zinc-500 tabular-nums">
                    {stage.completedAt
                      ? new Date(stage.completedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })
                      : `+${stage.offsetSeconds}s`}
                  </time>
                </div>
                <p className="mt-0.5 text-xs text-zinc-500">{stage.description}</p>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Actions */}
      {!lifecycle.isTerminal && (onAdvanceNext || (lifecycle.isCancellable && onCancel)) && (
        <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-zinc-100 pt-3">
          {lifecycle.isCancellable && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
            >
              Cancel Order
            </button>
          )}
          {onAdvanceNext && (
            <button
              type="button"
              disabled={advancing}
              onClick={onAdvanceNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
            >
              <FastForward className="h-3.5 w-3.5" />
              {advancing ? "Advancing..." : `Simulate ${lifecycle.nextStatus}`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
