'use client';

import React, { useEffect } from "react";
import { Clock, Flame, ShieldAlert, SlidersHorizontal, Star, X } from "lucide-react";
import {
  CANONICAL_ALLERGENS,
  DATASET_CITIES,
  DIET_TYPES,
  type CanonicalAllergen,
  type DatasetCity,
  type DietType,
} from "@twiggy/contracts";
import { cn } from "../../lib/utils";
import { Checkbox } from "../forms/Checkbox";
import { Select } from "../forms/Select";
import type { DiscoveryFilterState, DiscoverySpiceFilter } from "./discoveryFilters";

export interface DiscoveryFilterDrawerProps {
  open: boolean;
  onClose: () => void;
  filters: DiscoveryFilterState;
  onChange: (patch: Partial<DiscoveryFilterState>) => void;
  onReset: () => void;
  totalMatched?: number;
}

/**
 * Step 9.5 — Slide-Over Consumer Food Discovery Filter Drawer.
 * Covers City, Diet, Allergen exclusions, Price Band (₹–₹₹₹₹), Dish Budget,
 * Rating floor (3.5+/4.0+/4.5+), Haversine Delivery ETA, Spice level & Opening status.
 */
export function DiscoveryFilterDrawer({
  open,
  onClose,
  filters,
  onChange,
  onReset,
  totalMatched,
}: DiscoveryFilterDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const toggleAllergen = (alg: CanonicalAllergen) => {
    const exists = filters.excludeAllergens.includes(alg);
    onChange({
      excludeAllergens: exists
        ? filters.excludeAllergens.filter((a) => a !== alg)
        : [...filters.excludeAllergens, alg],
      page: 1,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Restaurant and food filters"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        className="fixed inset-0 bg-twiggy-charcoal/45 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-popover animate-twiggy-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-twiggy-forest" />
            <h2 className="text-sm font-bold text-twiggy-charcoal">Filter Restaurants & Dishes</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filter drawer"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-twiggy-cream hover:text-twiggy-charcoal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Filter Sections */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 text-xs">
          {/* City & Diet */}
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="City"
              value={filters.city}
              onChange={(e) => onChange({ city: e.target.value as DatasetCity | "", page: 1 })}
              options={[
                { value: "", label: "All 6 Cities" },
                ...DATASET_CITIES.map((c) => ({ value: c, label: c })),
              ]}
            />
            <Select
              label="Dietary Filter"
              value={filters.diet}
              onChange={(e) => onChange({ diet: e.target.value as DietType | "", page: 1 })}
              options={[
                { value: "", label: "Profile Default" },
                ...DIET_TYPES.map((d) => ({ value: d, label: d.toUpperCase() })),
              ]}
            />
          </div>

          {/* Price Range Band (₹ - ₹₹₹) */}
          <section className="space-y-2">
            <h3 className="font-bold text-twiggy-charcoal">Price Range</h3>
            <div className="grid grid-cols-4 gap-2">
              {[
                { val: null, label: "Any" },
                { val: 1, label: "₹ Budget" },
                { val: 2, label: "≤ ₹₹" },
                { val: 3, label: "≤ ₹₹₹" },
              ].map((opt) => (
                <button
                  key={String(opt.val)}
                  type="button"
                  onClick={() => onChange({ maxPriceBand: opt.val, page: 1 })}
                  className={cn(
                    "rounded-twiggy-sm border px-2 py-2 font-semibold transition-colors",
                    filters.maxPriceBand === opt.val
                      ? "border-twiggy-forest bg-twiggy-mint text-twiggy-forest"
                      : "border-slate-200 bg-twiggy-cream/60 text-slate-700 hover:bg-twiggy-cream",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* Max Dish Budget (INR) */}
          <section className="space-y-2">
            <h3 className="font-bold text-twiggy-charcoal">Max Dish Price (INR)</h3>
            <div className="grid grid-cols-4 gap-2 tabular-nums">
              {[null, 150, 300, 500].map((cap) => (
                <button
                  key={String(cap)}
                  type="button"
                  onClick={() => onChange({ maxBudget: cap, page: 1 })}
                  className={cn(
                    "rounded-twiggy-sm border px-2 py-2 font-semibold transition-colors",
                    filters.maxBudget === cap
                      ? "border-twiggy-forest bg-twiggy-mint text-twiggy-forest"
                      : "border-slate-200 bg-twiggy-cream/60 text-slate-700 hover:bg-twiggy-cream",
                  )}
                >
                  {cap === null ? "Any" : `≤ ₹${cap}`}
                </button>
              ))}
            </div>
          </section>

          {/* Rating Floor */}
          <section className="space-y-2">
            <h3 className="inline-flex items-center gap-1.5 font-bold text-twiggy-charcoal">
              <Star className="h-3.5 w-3.5 fill-twiggy-citrus-bright text-twiggy-citrus" />
              Minimum Rating
            </h3>
            <div className="grid grid-cols-4 gap-2 tabular-nums">
              {[null, 3.5, 4.0, 4.5].map((r) => (
                <button
                  key={String(r)}
                  type="button"
                  onClick={() => onChange({ minRating: r, page: 1 })}
                  className={cn(
                    "rounded-twiggy-sm border px-2 py-2 font-semibold transition-colors",
                    filters.minRating === r
                      ? "border-twiggy-forest bg-twiggy-mint text-twiggy-forest"
                      : "border-slate-200 bg-twiggy-cream/60 text-slate-700 hover:bg-twiggy-cream",
                  )}
                >
                  {r === null ? "Any" : `${r.toFixed(1)}+ stars`}
                </button>
              ))}
            </div>
          </section>

          {/* Delivery ETA */}
          <section className="space-y-2">
            <h3 className="inline-flex items-center gap-1.5 font-bold text-twiggy-charcoal">
              <Clock className="h-3.5 w-3.5 text-twiggy-fresh" />
              Max Delivery ETA (Prep + Haversine Travel)
            </h3>
            <div className="grid grid-cols-4 gap-2 tabular-nums">
              {[null, 25, 30, 45].map((eta) => (
                <button
                  key={String(eta)}
                  type="button"
                  onClick={() => onChange({ maxEtaMinutes: eta, page: 1 })}
                  className={cn(
                    "rounded-twiggy-sm border px-2 py-2 font-semibold transition-colors",
                    filters.maxEtaMinutes === eta
                      ? "border-twiggy-forest bg-twiggy-mint text-twiggy-forest"
                      : "border-slate-200 bg-twiggy-cream/60 text-slate-700 hover:bg-twiggy-cream",
                  )}
                >
                  {eta === null ? "Any" : `≤ ${eta}m`}
                </button>
              ))}
            </div>
          </section>

          {/* Spice Preference */}
          <section className="space-y-2">
            <h3 className="inline-flex items-center gap-1.5 font-bold text-twiggy-charcoal">
              <Flame className="h-3.5 w-3.5 text-orange-600" />
              Spice Preference
            </h3>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  ["any", "Any"],
                  ["mild", "Mild ≤2"],
                  ["medium", "Med 2–3"],
                  ["spicy", "Spicy ≥3"],
                ] as const satisfies ReadonlyArray<readonly [DiscoverySpiceFilter, string]>
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onChange({ spice: val, page: 1 })}
                  className={cn(
                    "rounded-twiggy-sm border px-2 py-2 font-semibold transition-colors",
                    filters.spice === val
                      ? "border-twiggy-forest bg-twiggy-mint text-twiggy-forest"
                      : "border-slate-200 bg-twiggy-cream/60 text-slate-700 hover:bg-twiggy-cream",
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </section>

          {/* Allergen Exclusions */}
          <section className="space-y-2">
            <h3 className="inline-flex items-center gap-1.5 font-bold text-twiggy-charcoal">
              <ShieldAlert className="h-3.5 w-3.5 text-twiggy-coral" />
              Exclude Allergens (Unioned With Saved Profile)
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {CANONICAL_ALLERGENS.map((alg) => (
                <Checkbox
                  key={alg}
                  label={alg.replace("_", " ")}
                  checked={filters.excludeAllergens.includes(alg)}
                  onChange={() => toggleAllergen(alg)}
                />
              ))}
            </div>
            <p className="rounded-twiggy-sm bg-twiggy-cream px-3 py-2 text-[11px] text-slate-600">
              Dishes without listed allergens in the dataset display an honest disclosure rather than
              claiming absence of trace allergens.
            </p>
          </section>

          {/* Opening Status */}
          <section className="border-t border-slate-100 pt-3">
            <Checkbox
              label="Open restaurants only"
              description="Hide partner kitchens currently closed outside operating hours"
              checked={filters.openOnly}
              onChange={(e) => onChange({ openOnly: e.target.checked, page: 1 })}
            />
          </section>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
          <button
            type="button"
            onClick={onReset}
            className="rounded-twiggy-sm border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-twiggy-cream"
          >
            Reset all
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-twiggy-sm bg-twiggy-forest px-4 py-2.5 text-xs font-semibold text-white hover:bg-twiggy-forest-hover tabular-nums"
          >
            {totalMatched !== undefined
              ? `Show ${totalMatched} Restaurant${totalMatched === 1 ? "" : "s"}`
              : "Apply Filters"}
          </button>
        </div>
      </div>
    </div>
  );
}
