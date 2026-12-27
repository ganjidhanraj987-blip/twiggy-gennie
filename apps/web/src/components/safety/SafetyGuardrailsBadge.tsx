'use client';

import React from "react";
import { ShieldCheck } from "lucide-react";
import type { DietType } from "@twiggy/contracts";

export function SafetyGuardrailsBadge({
  diet,
  allergens,
  defaultBudget,
}: {
  diet: DietType;
  allergens: string[];
  defaultBudget: number;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-200 bg-[#FAF8F5] px-3.5 py-2 text-xs">
      <span className="inline-flex items-center gap-1.5 font-semibold text-[#14532D]">
        <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
        Active Guardrails:
      </span>
      <span className="rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 font-medium text-zinc-800">
        Diet: {diet.toUpperCase()}
      </span>
      <span className="rounded-full border border-rose-200 bg-white px-2.5 py-0.5 font-medium text-zinc-800">
        Avoid: {allergens.length > 0 ? allergens.join(", ") : "None"}
      </span>
      <span className="rounded-full border border-amber-200 bg-white px-2.5 py-0.5 font-medium text-zinc-800 tabular-nums">
        Budget: ₹{defaultBudget}
      </span>
    </div>
  );
}
