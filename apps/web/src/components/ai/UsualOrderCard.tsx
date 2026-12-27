'use client';

import React from "react";
import {
  Clock,
  History,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Store,
} from "lucide-react";
import type { UsualOrderSuggestion } from "@twiggy/contracts";
import { formatEtaMinutes, formatInr } from "../../design-system";
import { FoodBadge } from "../food/FoodBadge";

/**
 * Step 10.2 — "Your usual order from Meghana's?" Proactive Reorder Card.
 * Displays real historical order items re-verified against live restaurant/dish availability
 * and current PolicyEngine dietary & allergen safety rules before adding to cart.
 */
export function UsualOrderCard({
  suggestion,
  reordering = false,
  onReorder,
}: {
  suggestion: UsualOrderSuggestion;
  reordering?: boolean;
  onReorder: (restaurantId: string) => void;
}) {
  const canReorder =
    !reordering &&
    suggestion.restaurantIsOpen &&
    suggestion.eligibleItemCount > 0 &&
    suggestion.readiness !== "RESTAURANT_CLOSED" &&
    suggestion.readiness !== "BLOCKED_BY_SAFETY";

  return (
    <section className="rounded-card border border-emerald-200 bg-white p-4 text-xs shadow-surface">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-twiggy-mint px-2.5 py-0.5 text-[10px] font-bold text-twiggy-forest">
            <History className="h-3 w-3 text-twiggy-fresh" />
            Preference Memory · Ordered {suggestion.orderCount}×
          </span>
          <h3 className="mt-1.5 text-sm font-bold text-twiggy-charcoal">
            {suggestion.promptText}
          </h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-600 tabular-nums">
            <Store className="h-3.5 w-3.5 text-twiggy-fresh" />
            <span>
              {suggestion.restaurantName} ({suggestion.restaurantCity})
            </span>
            <span>·</span>
            <Clock className="h-3 w-3 text-slate-400" />
            <span>{formatEtaMinutes(suggestion.estimatedMinutes)}</span>
          </p>
        </div>

        <FoodBadge kind={suggestion.restaurantIsOpen ? "open" : "closed"} />
      </div>

      {/* Reapplied Safety Audit Strip */}
      <div className="mt-2.5 flex items-center gap-1.5 rounded-twiggy-sm bg-twiggy-cream px-2.5 py-1.5 text-[11px] text-twiggy-forest">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-twiggy-fresh" />
        <span>{suggestion.safetyAuditSummary}</span>
      </div>

      {/* Verified Item List */}
      <ul className="mt-3 divide-y divide-slate-100">
        {suggestion.items.map((item) => {
          const blocked = item.status === "BLOCKED_BY_SAFETY_POLICY";
          const unavailable = item.status === "UNAVAILABLE";
          return (
            <li
              key={item.dishId}
              className="flex flex-wrap items-start justify-between gap-2 py-2"
            >
              <div className="min-w-0 flex-1">
                <p
                  className={
                    blocked || unavailable
                      ? "font-semibold text-slate-400 line-through"
                      : "font-semibold text-twiggy-charcoal"
                  }
                >
                  <span className="tabular-nums">{item.historicalQuantity}×</span> {item.dishName}
                </p>
                {(blocked || unavailable) && (
                  <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-twiggy-coral">
                    <ShieldAlert className="h-3 w-3 shrink-0" />
                    <span>{item.policyViolationReason ?? "Currently unavailable"}</span>
                  </p>
                )}
                {item.status === "PRICE_CHANGED" && item.priceDeltaInr !== null && (
                  <p className="mt-0.5 text-[10px] font-medium text-amber-800 tabular-nums">
                    Price updated from {formatInr(item.historicalUnitPriceInr)} →{" "}
                    {formatInr(item.currentUnitPriceInr ?? item.historicalUnitPriceInr)}
                  </p>
                )}
              </div>

              <span className="shrink-0 font-bold text-twiggy-charcoal tabular-nums">
                {item.currentUnitPriceInr !== null
                  ? formatInr(item.currentUnitPriceInr * item.historicalQuantity)
                  : "—"}
              </span>
            </li>
          );
        })}
      </ul>

      {/* Footer Total & Reorder CTA */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="tabular-nums">
          <span className="block text-[10px] text-slate-500">Verified All-In Estimate</span>
          <span className="text-sm font-bold text-twiggy-charcoal">
            {suggestion.eligibleItemCount > 0
              ? formatInr(suggestion.estimatedPricing.total)
              : "Unavailable"}
          </span>
        </div>

        <button
          type="button"
          disabled={!canReorder}
          onClick={() => onReorder(suggestion.restaurantId)}
          className="inline-flex items-center gap-1.5 rounded-twiggy-sm bg-twiggy-forest px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-twiggy-forest-hover disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {reordering
            ? "Adding Usual..."
            : suggestion.readiness === "RESTAURANT_CLOSED"
              ? "Kitchen Closed"
              : suggestion.readiness === "BLOCKED_BY_SAFETY"
                ? "Blocked by Current Profile"
                : "Add Usual to Cart"}
        </button>
      </div>
    </section>
  );
}
