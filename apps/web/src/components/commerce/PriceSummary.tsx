"use client";

import React from "react";
import { ShieldAlert, Sparkles } from "lucide-react";
import type { CartPricingView } from "@twiggy/contracts";

export function PriceSummary({ pricing }: { pricing: CartPricingView }) {
  const remainingForFree =
    pricing.freeDeliveryThreshold > 0 && pricing.subtotal > 0
      ? Math.max(0, pricing.freeDeliveryThreshold - pricing.subtotal)
      : 0;

  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-[#FAF8F5] p-4">
      {remainingForFree > 0 && (
        <div className="mb-3 flex items-center gap-2 rounded-xl bg-[#DCFCE7] px-3 py-2 text-xs font-medium text-[#14532D]">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span className="tabular-nums">Add ₹{remainingForFree} more for free delivery</span>
        </div>
      )}

      <dl className="space-y-2 text-sm">
        <div className="flex justify-between text-zinc-600">
          <dt>Item Subtotal</dt>
          <dd className="font-medium text-zinc-900 tabular-nums">₹{pricing.subtotal}</dd>
        </div>
        <div className="flex justify-between text-zinc-600">
          <dt>Delivery Fee</dt>
          <dd
            className={`font-medium tabular-nums ${pricing.freeDeliveryApplied ? "text-[#16A34A]" : "text-zinc-900"}`}
          >
            {pricing.freeDeliveryApplied ? "FREE" : `₹${pricing.deliveryFee}`}
          </dd>
        </div>
        {pricing.taxRatePercent > 0 && (
          <div className="flex justify-between text-zinc-600">
            <dt>GST ({pricing.taxRatePercent}%)</dt>
            <dd className="font-medium text-zinc-900 tabular-nums">₹{pricing.taxAmount}</dd>
          </div>
        )}
        <div className="mt-2 flex justify-between border-t border-zinc-200 pt-2.5 text-base font-bold text-zinc-900">
          <dt>Total</dt>
          <dd className="tabular-nums">₹{pricing.total}</dd>
        </div>
      </dl>

      {pricing.requiresHighValueConfirm && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>Orders above ₹2,000 require explicit renewed confirmation before placement.</span>
        </div>
      )}
    </div>
  );
}
