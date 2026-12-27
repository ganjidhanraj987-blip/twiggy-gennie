'use client';

import React from "react";
import { Clock, Flame, Leaf, MapPin, ShieldAlert, Sparkles, Wallet } from "lucide-react";
import type {
  CanonicalExtractedIntent,
  IntentSafetyConflict,
} from "@twiggy/contracts";

/**
 * Step 8.3 — Visualizes structured constraints extracted from the user's natural-language
 * query (diet, max budget, max ETA, allergens to avoid, spice preference, city) plus any
 * detected dish-vs-profile safety conflicts before search/cart execution.
 */
export function ExtractedConstraintsBar({
  extracted,
  safetyConflicts = [],
}: {
  extracted: CanonicalExtractedIntent;
  safetyConflicts?: readonly IntentSafetyConflict[];
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-[#FAF8F5] p-3.5 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#14532D] px-2.5 py-0.5 text-[11px] font-semibold text-white">
          <Sparkles className="h-3 w-3 text-[#DCFCE7]" />
          Extracted Constraints
        </span>

        <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-medium text-zinc-700">
          <MapPin className="h-3 w-3 text-[#16A34A]" />
          {extracted.city}
        </span>

        {extracted.diet && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-[#DCFCE7] px-2.5 py-0.5 font-semibold text-[#14532D]">
            <Leaf className="h-3 w-3 text-[#16A34A]" />
            Diet: {extracted.diet}
          </span>
        )}

        {extracted.max_budget !== null && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-900 tabular-nums">
            <Wallet className="h-3 w-3 text-amber-600" />
            Max ₹{extracted.max_budget.toLocaleString("en-IN")}
          </span>
        )}

        {extracted.max_eta_minutes !== null && (
          <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 font-semibold text-sky-900 tabular-nums">
            <Clock className="h-3 w-3 text-sky-600" />
            ≤ {extracted.max_eta_minutes} min
          </span>
        )}

        {extracted.spice_preference && (
          <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 font-semibold text-orange-900">
            <Flame className="h-3 w-3 text-orange-600" />
            {extracted.spice_preference}
          </span>
        )}

        {extracted.allergens_to_avoid.map((alg) => (
          <span
            key={alg}
            className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-900"
          >
            No {alg}
          </span>
        ))}

        {extracted.quantity !== null && (
          <span className="rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-semibold text-zinc-800 tabular-nums">
            Qty: {extracted.quantity}
          </span>
        )}
      </div>

      {safetyConflicts.length > 0 && (
        <div className="mt-2.5 space-y-1.5">
          {safetyConflicts.map((c, idx) => (
            <div
              key={`${c.kind}-${idx}`}
              className={
                c.severity === "BLOCKING"
                  ? "flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-900"
                  : "flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-950"
              }
            >
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">{c.reason}</p>
                {c.suggestedAlternativeQuery && (
                  <p className="mt-0.5 text-[10px] opacity-90">
                    Safe alternative search: <strong>{c.suggestedAlternativeQuery}</strong>
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
