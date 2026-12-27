'use client';

import React from "react";
import { Ban, History, Package, Repeat, Store, Wallet } from "lucide-react";
import type { GenieConversationState, MultiTurnResolution } from "@twiggy/contracts";

/**
 * Step 8.4 — Displays live multi-turn working memory carried across Genie turns
 * (active restaurant, excluded restaurants/dishes, focused dish, active budget cap,
 * active order ID, and contextual follow-up resolution badge).
 */
export function MultiTurnContextBar({
  state,
  resolution,
}: {
  state: GenieConversationState;
  resolution?: MultiTurnResolution | null;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 text-xs shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide text-[#14532D]">
          <History className="h-3.5 w-3.5 text-[#16A34A]" />
          Multi-Turn Working Memory (Turn {state.turnCount})
        </span>

        {resolution && resolution.followUpType !== "NONE" && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-[#DCFCE7] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#14532D]">
            <Repeat className="h-3 w-3 text-[#16A34A]" />
            {resolution.followUpType}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {state.activeRestaurantName && (
          <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-[#FAF8F5] px-2.5 py-0.5 font-medium text-zinc-800">
            <Store className="h-3 w-3 text-[#16A34A]" />
            {state.activeRestaurantName}
          </span>
        )}

        {state.lastFocusedDishName && (
          <span className="rounded-full border border-emerald-200 bg-[#DCFCE7]/70 px-2.5 py-0.5 font-medium text-[#14532D]">
            Focused: {state.lastFocusedDishName}
          </span>
        )}

        {state.carriedConstraints.requestedBudgetInr != null && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-900 tabular-nums">
            <Wallet className="h-3 w-3 text-amber-600" />
            Cap ₹{state.carriedConstraints.requestedBudgetInr.toLocaleString("en-IN")}
          </span>
        )}

        {state.excludedRestaurantIds.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-medium text-rose-800">
            <Ban className="h-3 w-3 text-rose-600" />
            Skipped {state.excludedRestaurantIds.length} restaurant
            {state.excludedRestaurantIds.length > 1 ? "s" : ""}
          </span>
        )}

        {state.excludedDishKeywords.map((kw) => (
          <span
            key={kw}
            className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-medium text-rose-800"
          >
            Replaced: {kw}
          </span>
        ))}

        {state.activeOrderId && (
          <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-violet-900">
            <Package className="h-3 w-3 text-violet-600" />
            {state.activeOrderId}
          </span>
        )}
      </div>

      {resolution?.resolvedFromPreviousTurn && (
        <p className="mt-2 text-[11px] text-zinc-600">{resolution.explanation}</p>
      )}
    </div>
  );
}
