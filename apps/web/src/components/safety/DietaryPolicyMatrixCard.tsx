'use client';

import React from "react";
import { ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { DIET_DESCRIPTIONS, type DietType } from "@twiggy/contracts";

export function DietaryPolicyMatrixCard({
  activeDiet,
  incompatibleCount = 0,
  onPruneIncompatible,
  pruning = false,
}: {
  activeDiet: DietType;
  incompatibleCount?: number;
  onPruneIncompatible?: () => void;
  pruning?: boolean;
}) {
  const meta = DIET_DESCRIPTIONS[activeDiet];

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#14532D]">
            <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
            Backend Dietary Protection: {meta.label}
          </div>
          <p className="mt-1 text-xs text-zinc-600">{meta.summary}</p>
          <p className="mt-1 text-[11px] font-medium text-[#14532D]">{meta.guardrail}</p>
        </div>
      </div>

      {activeDiet === "jain" && (
        <div className="mt-3 rounded-xl border border-emerald-200 bg-[#FAF8F5] px-3 py-2 text-[11px] text-zinc-700">
          <strong>Veg ≠ Jain:</strong> Standard vegetarian dishes without explicit{" "}
          <code className="rounded bg-zinc-100 px-1 py-0.5">jainFriendly = true</code> are
          automatically blocked at search, cart, preview, and checkout.
        </div>
      )}

      {incompatibleCount > 0 && onPruneIncompatible && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-900">
          <div className="flex items-center gap-2 font-medium">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              {incompatibleCount} cart item{incompatibleCount > 1 ? "s" : ""} conflict with your{" "}
              {meta.label} profile.
            </span>
          </div>
          <button
            type="button"
            disabled={pruning}
            onClick={onPruneIncompatible}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {pruning ? "Removing..." : "Remove Conflicts"}
          </button>
        </div>
      )}
    </div>
  );
}
