'use client';

import React from "react";
import { Check } from "lucide-react";
import { cn } from "../../lib/utils";
import { CHECKOUT_STAGE_SPECS, type CheckoutStageId } from "./checkoutFlow";

/**
 * Step 9.6 — 7-Stage Checkout Progress Stepper:
 * Cart Review → Item Validation → Delivery Details → Price Summary →
 * Confirmation Preview → User Approval → Order Success.
 */
export function CheckoutStepper({
  activeStage,
  className,
}: {
  activeStage: CheckoutStageId;
  className?: string;
}) {
  const activeIdx = CHECKOUT_STAGE_SPECS.findIndex((s) => s.id === activeStage);

  return (
    <nav
      aria-label="Checkout progress"
      className={cn(
        "rounded-twiggy-lg border border-slate-200 bg-white p-4 shadow-surface",
        className,
      )}
    >
      <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
        {CHECKOUT_STAGE_SPECS.map((stage, idx) => {
          const completed = idx < activeIdx || activeStage === "order_success";
          const current = idx === activeIdx && activeStage !== "order_success";
          return (
            <li
              key={stage.id}
              aria-current={current ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-twiggy-sm border px-2.5 py-2 text-xs transition-colors",
                current
                  ? "border-twiggy-forest bg-twiggy-mint/60 font-bold text-twiggy-forest"
                  : completed
                    ? "border-emerald-200 bg-twiggy-cream/80 font-semibold text-twiggy-forest"
                    : "border-slate-200 bg-white text-slate-500",
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold tabular-nums",
                  completed
                    ? "bg-twiggy-fresh text-white"
                    : current
                      ? "bg-twiggy-forest text-white"
                      : "bg-slate-100 text-slate-500",
                )}
              >
                {completed ? <Check className="h-3 w-3" /> : stage.order}
              </span>
              <span className="truncate">{stage.shortLabel}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
