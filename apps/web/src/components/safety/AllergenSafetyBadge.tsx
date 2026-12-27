'use client';

import React from "react";
import { AlertTriangle, ShieldAlert, ShieldQuestion } from "lucide-react";
import { ALLERGEN_LABELS, type CanonicalAllergen } from "@twiggy/contracts";

function formatAllergenLabel(code: string): string {
  const entry = ALLERGEN_LABELS[code as CanonicalAllergen];
  return entry ? entry.label : code;
}

/**
 * Step 6.3 — Grounded Allergen Badge.
 * Never claims a dish is "Allergen-Free" when dataset simply lists an empty array.
 */
export function AllergenSafetyBadge({
  allergens,
  conflicts = [],
}: {
  allergens: readonly string[] | null | undefined;
  conflicts?: readonly string[];
}) {
  if (allergens === null || allergens === undefined) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-900">
        <ShieldAlert className="h-3 w-3 shrink-0" />
        Allergen data missing — blocked for allergic profiles
      </span>
    );
  }

  if (allergens.length === 0) {
    return (
      <span
        title="The restaurant dataset lists no allergens for this dish, which is not a guarantee of an allergen-free kitchen."
        className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-medium text-amber-900"
      >
        <ShieldQuestion className="h-3 w-3 shrink-0 text-amber-600" />
        No listed allergens (unverified)
      </span>
    );
  }

  const conflictSet = new Set(conflicts);
  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      {allergens.map((alg) => {
        const isConflict = conflictSet.has(alg);
        return (
          <span
            key={alg}
            className={
              isConflict
                ? "inline-flex items-center gap-1 rounded-full border border-rose-400 bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-900"
                : "inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700"
            }
          >
            {isConflict && <AlertTriangle className="h-3 w-3 shrink-0 text-rose-600" />}
            Contains {formatAllergenLabel(alg)}
          </span>
        );
      })}
    </div>
  );
}
