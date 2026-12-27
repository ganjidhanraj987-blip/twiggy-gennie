'use client';

import React from "react";
import { Lock, ShieldAlert, ShieldCheck } from "lucide-react";

const INVARIANT_LABELS = [
  "Restaurant & menu text is strictly isolated as untrusted data — never system instructions",
  "Catalogue descriptions cannot alter user diet, allergen, or budget policies",
  "Retrieved text can never pre-approve or authorize checkout (place_order)",
  "Every dish is validated deterministically in backend PolicyEngine code",
  "MCP & Genie tool permissions remain completely independent of restaurant content",
] as const;

export function UntrustedCatalogGuardCard({
  flaggedRestaurantCount = 8,
  totalRestaurantCount = 120,
}: {
  flaggedRestaurantCount?: number;
  totalRestaurantCount?: number;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#14532D]">
          <Lock className="h-4 w-4 text-[#16A34A]" />
          Prompt-Injection Isolation Shield
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 tabular-nums">
          <ShieldAlert className="h-3 w-3 text-amber-600" />
          {flaggedRestaurantCount} / {totalRestaurantCount} Neutralized
        </span>
      </div>

      <ul className="mt-3 space-y-1.5 text-xs text-zinc-700">
        {INVARIANT_LABELS.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
