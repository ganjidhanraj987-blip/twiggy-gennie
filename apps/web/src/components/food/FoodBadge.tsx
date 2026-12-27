'use client';

import React from "react";
import { Flame, Leaf, ShieldAlert, Sparkles } from "lucide-react";
import type { DishVegType } from "@twiggy/contracts";
import { cn } from "../../lib/utils";

export type FoodBadgeKind =
  | "veg"
  | "egg"
  | "nonveg"
  | "jain"
  | "spice"
  | "allergen"
  | "sanitized"
  | "open"
  | "closed";

export function FoodBadge({
  kind,
  label,
  spiceLevel,
  className,
}: {
  kind: FoodBadgeKind;
  label?: string;
  spiceLevel?: number;
  className?: string;
}) {
  if (kind === "jain") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-twiggy-mint px-2.5 py-0.5 text-[11px] font-semibold text-twiggy-forest",
          className,
        )}
      >
        <Sparkles className="h-3 w-3 text-twiggy-fresh" />
        {label ?? "Jain-Certified"}
      </span>
    );
  }

  if (kind === "veg") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-twiggy-forest",
          className,
        )}
      >
        <Leaf className="h-3 w-3 text-twiggy-fresh" />
        {label ?? "Veg"}
      </span>
    );
  }

  if (kind === "egg") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-amber-200 bg-twiggy-citrus-surface px-2 py-0.5 text-[11px] font-semibold text-amber-900",
          className,
        )}
      >
        {label ?? "Contains Egg"}
      </span>
    );
  }

  if (kind === "nonveg") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-rose-200 bg-twiggy-coral-surface px-2 py-0.5 text-[11px] font-semibold text-rose-900",
          className,
        )}
      >
        {label ?? "Non-Veg"}
      </span>
    );
  }

  if (kind === "spice") {
    const level = Math.max(0, Math.min(5, Math.round(spiceLevel ?? 0)));
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-900 tabular-nums",
          className,
        )}
      >
        <Flame className="h-3 w-3 text-orange-600" />
        {label ?? `Spice ${level}/5`}
      </span>
    );
  }

  if (kind === "allergen") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-rose-200 bg-twiggy-coral-surface px-2 py-0.5 text-[11px] font-semibold text-rose-900",
          className,
        )}
      >
        <ShieldAlert className="h-3 w-3 text-twiggy-coral" />
        {label ?? "Allergen Notice"}
      </span>
    );
  }

  if (kind === "open") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full bg-twiggy-mint px-2.5 py-0.5 text-[11px] font-semibold text-twiggy-forest",
          className,
        )}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-twiggy-fresh-bright" />
        {label ?? "Open Now"}
      </span>
    );
  }

  if (kind === "sanitized") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-900",
          className,
        )}
      >
        <ShieldAlert className="h-3 w-3 text-sky-600" />
        {label ?? "Catalog Sanitized"}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600",
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
      {label ?? "Closed"}
    </span>
  );
}

export function vegTypeToBadgeKind(
  vegType: DishVegType,
  jainFriendly = false,
): "veg" | "egg" | "nonveg" | "jain" {
  if (jainFriendly) return "jain";
  return vegType;
}
