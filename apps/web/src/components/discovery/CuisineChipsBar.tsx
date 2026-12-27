'use client';

import React from "react";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "../../lib/utils";
import { DATASET_CUISINES } from "./discoveryFilters";

export interface CuisineChipsBarProps {
  selected: string;
  onSelect: (cuisine: string) => void;
  className?: string;
}

/**
 * Step 9.5 — Horizontal Cuisine Chips Bar grounded in the exact 8 dataset cuisines.
 */
export function CuisineChipsBar({ selected, onSelect, className }: CuisineChipsBarProps) {
  const options = ["All", ...DATASET_CUISINES];

  return (
    <div
      role="group"
      aria-label="Filter restaurants by cuisine"
      className={cn("flex items-center gap-2 overflow-x-auto pb-1", className)}
    >
      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
        <UtensilsCrossed className="h-3.5 w-3.5" />
        Cuisines
      </span>

      {options.map((cuisine) => {
        const active = selected === cuisine;
        return (
          <button
            key={cuisine}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(cuisine)}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
              active
                ? "bg-twiggy-forest text-white shadow-surface"
                : "border border-slate-200 bg-twiggy-cream text-slate-700 hover:border-twiggy-forest/40 hover:bg-twiggy-mint/60 hover:text-twiggy-forest",
            )}
          >
            {cuisine}
          </button>
        );
      })}
    </div>
  );
}
