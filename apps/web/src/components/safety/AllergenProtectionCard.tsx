'use client';

import React from "react";
import { ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { ALLERGEN_LABELS, type CanonicalAllergen } from "@twiggy/contracts";

export function AllergenProtectionCard({
  allergens,
  conflictingCount = 0,
  unverifiedCount = 0,
  onPruneConflicts,
  pruning = false,
}: {
  allergens: readonly string[];
  conflictingCount?: number;
  unverifiedCount?: number;
  onPruneConflicts?: () => void;
  pruning?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#14532D]">
        <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
        Backend Allergen Protection ({allergens.length} active)
      </div>

      {allergens.length === 0 ? (
        <p className="mt-1.5 text-xs text-zinc-600">
          No allergen restrictions configured. You can add peanut, tree nut, dairy, gluten, egg,
          shellfish, or soy blocks in Profile Settings.
        </p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {allergens.map((alg) => {
            const label = ALLERGEN_LABELS[alg as CanonicalAllergen]?.label ?? alg;
            return (
              <span
                key={alg}
                className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-900"
              >
                Blocks: {label}
              </span>
            );
          })}
        </div>
      )}

      <p className="mt-2.5 rounded-xl border border-amber-200 bg-[#FAF8F5] px-3 py-2 text-[11px] text-zinc-700">
        <strong>Fail-Closed Guarantee:</strong> Dishes with known allergen conflicts or missing
        metadata are blocked before cart add and revalidated atomically at checkout. Missing data is
        never treated as proof of safety.
      </p>

      {unverifiedCount > 0 && (
        <p className="mt-2 text-[11px] font-medium text-amber-800">
          Notice: {unverifiedCount} item{unverifiedCount > 1 ? "s" : ""} in your cart list no
          allergens in the dataset (not certified allergen-free).
        </p>
      )}

      {conflictingCount > 0 && onPruneConflicts && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-900">
          <div className="flex items-center gap-2 font-medium">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              {conflictingCount} cart item{conflictingCount > 1 ? "s" : ""} conflict with your
              allergen guardrails.
            </span>
          </div>
          <button
            type="button"
            disabled={pruning}
            onClick={onPruneConflicts}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {pruning ? "Removing..." : "Remove Unsafe Items"}
          </button>
        </div>
      )}
    </div>
  );
}
