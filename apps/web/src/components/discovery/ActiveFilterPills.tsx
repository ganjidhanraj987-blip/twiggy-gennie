'use client';

import React from "react";
import { RotateCcw, X } from "lucide-react";
import type { ActiveFilterPill, DiscoveryFilterState } from "./discoveryFilters";

export function ActiveFilterPills({
  pills,
  onClearPill,
  onResetAll,
}: {
  pills: readonly ActiveFilterPill[];
  onClearPill: (patch: Partial<DiscoveryFilterState>) => void;
  onResetAll: () => void;
}) {
  if (pills.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-[11px] font-semibold text-slate-500">Active filters:</span>
      {pills.map((pill) => (
        <span
          key={pill.key}
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-twiggy-mint px-2.5 py-1 text-[11px] font-semibold text-twiggy-forest"
        >
          <span>{pill.label}</span>
          <button
            type="button"
            onClick={() => onClearPill(pill.clearPatch)}
            aria-label={`Remove filter ${pill.label}`}
            className="rounded-full p-0.5 text-twiggy-forest/75 hover:bg-white hover:text-twiggy-charcoal"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}

      <button
        type="button"
        onClick={onResetAll}
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-white hover:text-twiggy-coral"
      >
        <RotateCcw className="h-3 w-3" />
        Clear all
      </button>
    </div>
  );
}
