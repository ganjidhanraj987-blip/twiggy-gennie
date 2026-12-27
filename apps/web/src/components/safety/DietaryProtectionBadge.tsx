'use client';

import React from "react";
import { Ban, Egg, Flame, Leaf, ShieldCheck } from "lucide-react";
import type { DishVegType } from "@twiggy/contracts";

export function DietaryProtectionBadge({
  vegType,
  jainFriendly,
  blockedReason,
}: {
  vegType: DishVegType;
  jainFriendly: boolean;
  blockedReason?: string | null;
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      {vegType === "veg" && (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#14532D]">
          <Leaf className="h-3 w-3 text-[#16A34A]" />
          Veg
        </span>
      )}
      {vegType === "veg" && jainFriendly && (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#14532D]/30 bg-[#14532D] px-2.5 py-0.5 text-[11px] font-semibold text-white">
          <ShieldCheck className="h-3 w-3 text-[#DCFCE7]" />
          Jain-Certified
        </span>
      )}
      {vegType === "egg" && (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
          <Egg className="h-3 w-3 text-amber-600" />
          Contains Egg
        </span>
      )}
      {vegType === "nonveg" && (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
          <Flame className="h-3 w-3 text-rose-600" />
          Non-Veg
        </span>
      )}
      {blockedReason && (
        <span
          title={blockedReason}
          className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-900"
        >
          <Ban className="h-3 w-3" />
          Blocked by Diet Policy
        </span>
      )}
    </div>
  );
}
