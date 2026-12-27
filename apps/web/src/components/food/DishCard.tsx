"use client";

import React from "react";
import { Clock, Plus, ShieldAlert, Star } from "lucide-react";
import type { DishVegType } from "@twiggy/contracts";
import { formatEtaMinutes, formatInr, formatRating, resolveDishImage } from "../../design-system";
import { cn } from "../../lib/utils";
import { TwiggyImage } from "../media/TwiggyImage";
import { MotionCard } from "../motion/TwiggyMotion";
import { FoodBadge, vegTypeToBadgeKind } from "./FoodBadge";

export interface DishCardItem {
  id: string;
  name: string;
  price: number;
  vegType: DishVegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  allergenNotice: string;
  prepMinutes: number;
  rating?: number;
  cuisine?: string;
  available?: boolean;
  isEligibleForUser?: boolean;
  policyBlockCode?: string | null;
  policyBlockReason?: string | null;
}

export interface DishCardProps {
  dish: DishCardItem;
  cuisine?: string;
  onAdd?: (dish: DishCardItem) => void;
  adding?: boolean;
  className?: string;
}

/**
 * Step 9.2 + Chat 1 Upgrade — Grounded Dish Card with real curated food photography (`400×300`),
 * Framer Motion hover polish, Lucide Star rating, and strictly dataset-grounded dietary/allergen labels.
 */
export function DishCard({ dish, cuisine, onAdd, adding = false, className }: DishCardProps) {
  const isAvailable = dish.available !== false;
  const isBlocked = dish.isEligibleForUser === false;
  const disabled = !isAvailable || isBlocked || adding;
  const visual = resolveDishImage(dish.name, cuisine ?? dish.cuisine);

  return (
    <MotionCard
      disableHoverLift={disabled}
      className={cn(
        "group flex flex-col justify-between overflow-hidden rounded-card border bg-white shadow-surface transition-all",
        isBlocked
          ? "border-rose-200 bg-twiggy-coral-surface/35"
          : "border-slate-200 hover:border-twiggy-orange/45 hover:shadow-card",
        className,
      )}
    >
      <div className="flex gap-3.5 p-4">
        {/* Real Dish Thumbnail (zero emojis, zero CLS) */}
        <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded-twiggy-sm border border-slate-100">
          <TwiggyImage
            visual={visual}
            fill
            sizes="120px"
            className="h-full w-full"
            imageClassName="group-hover:scale-105"
          />
          {typeof dish.rating === "number" && dish.rating >= 4.5 && (
            <span className="absolute left-1.5 top-1.5 rounded-md bg-twiggy-navy/85 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-amber-300">
              TOP RATED
            </span>
          )}
        </div>

        {/* Grounded Dish Metadata */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h4 className="text-sm font-bold leading-snug text-twiggy-charcoal">{dish.name}</h4>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                  {dish.id}
                </span>
              </div>
            </div>
            <span className="shrink-0 text-sm font-bold text-twiggy-charcoal tabular-nums">
              {formatInr(dish.price)}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <FoodBadge kind={vegTypeToBadgeKind(dish.vegType, dish.jainFriendly)} />
            <FoodBadge
              kind="spice"
              label={
                dish.spiceLevel === 0
                  ? "No Spice"
                  : dish.spiceLevel <= 2
                    ? `Mild (${dish.spiceLevel}/5)`
                    : `Spicy (${dish.spiceLevel}/5)`
              }
            />
            {typeof dish.rating === "number" && (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                <Star className="h-3 w-3 fill-amber-400 text-amber-500" aria-hidden="true" />
                {formatRating(dish.rating)}
              </span>
            )}
            <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500 tabular-nums">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {formatEtaMinutes(dish.prepMinutes)}
            </span>
          </div>

          <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
            {dish.allergens.length > 0 ? (
              <span>
                <strong className="font-semibold text-slate-700">Contains:</strong>{" "}
                {dish.allergens.join(", ")}
              </span>
            ) : (
              <span>{dish.allergenNotice}</span>
            )}
          </p>
        </div>
      </div>

      {isBlocked && dish.policyBlockReason && (
        <div className="mx-4 mb-3 flex items-start gap-1.5 rounded-twiggy-sm border border-rose-200 bg-white px-2.5 py-2 text-[11px] text-twiggy-coral">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{dish.policyBlockReason}</span>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-slate-100 bg-twiggy-neutral/60 px-4 py-2.5">
        <span className="text-[11px] font-medium text-slate-500">
          {!isAvailable
            ? "Sold out today"
            : isBlocked
              ? "Blocked by safety profile"
              : "Ready to prepare"}
        </span>

        {onAdd && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onAdd(dish)}
            className={cn(
              "inline-flex items-center gap-1 rounded-twiggy-sm px-3.5 py-1.5 text-xs font-bold transition-colors",
              disabled
                ? "cursor-not-allowed bg-slate-200 text-slate-500"
                : "bg-twiggy-orange text-white shadow-sm hover:bg-twiggy-orange-hover active:scale-[0.98]",
            )}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {adding
              ? "Adding..."
              : isBlocked
                ? "Blocked"
                : !isAvailable
                  ? "Unavailable"
                  : "Add to Cart"}
          </button>
        )}
      </div>
    </MotionCard>
  );
}
