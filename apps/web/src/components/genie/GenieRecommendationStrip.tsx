'use client';

import React, { useMemo, useState } from "react";
import { Clock, LayoutGrid, List, Plus, RefreshCw, Star, Store } from "lucide-react";
import type { GenieRecommendationCard } from "@twiggy/contracts";
import {
  formatEtaMinutes,
  formatInr,
  formatRating,
  resolveDishImage,
} from "../../design-system";
import { FoodBadge } from "../food/FoodBadge";
import { TwiggyImage } from "../media/TwiggyImage";

type ProposalFilter = "all" | "veg" | "budget" | "fast";

/**
 * Chat 3 Upgrade — EatEasy Smart Assistant & BiteBerry inspired recommendation strip:
 * circular real-photo dish thumbnails, category filter tabs, list/grid view toggle,
 * and "Ask for new proposals" CTA button.
 */
export function GenieRecommendationStrip({
  recommendations,
  addingDishId,
  onAddDish,
  onAskNewProposals,
}: {
  recommendations: readonly GenieRecommendationCard[];
  addingDishId?: string | null;
  onAddDish: (rec: GenieRecommendationCard) => void;
  onAskNewProposals?: () => void;
}) {
  const [filter, setFilter] = useState<ProposalFilter>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const filtered = useMemo(() => {
    return recommendations.filter((rec) => {
      if (filter === "veg") return rec.vegType === "veg";
      if (filter === "budget") return rec.dishPriceInr <= 250;
      if (filter === "fast") return rec.estimatedMinutes <= 25;
      return true;
    });
  }, [recommendations, filter]);

  if (recommendations.length === 0) return null;

  return (
    <div className="space-y-3 rounded-card border border-slate-200/90 bg-twiggy-cream/60 p-3.5">
      {/* EatEasy Smart Assistant Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: `All (${recommendations.length})` },
              { id: "veg", label: "Veg & Jain" },
              { id: "budget", label: "Under ₹250" },
              { id: "fast", label: "Fast ≤ 25m" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                filter === tab.id
                  ? "bg-twiggy-orange text-white shadow-sm"
                  : "bg-white text-slate-600 hover:bg-orange-50 hover:text-twiggy-orange"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setViewMode("grid")}
              className={`rounded-full p-1 ${
                viewMode === "grid"
                  ? "bg-twiggy-navy text-white"
                  : "text-slate-500 hover:text-twiggy-charcoal"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode("list")}
              className={`rounded-full p-1 ${
                viewMode === "list"
                  ? "bg-twiggy-navy text-white"
                  : "text-slate-500 hover:text-twiggy-charcoal"
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {onAskNewProposals && (
            <button
              type="button"
              onClick={onAskNewProposals}
              className="inline-flex items-center gap-1 rounded-full bg-twiggy-navy px-3 py-1 text-[11px] font-bold text-white transition hover:bg-slate-800"
            >
              <RefreshCw className="h-3 w-3 text-orange-300" aria-hidden="true" />
              Ask for new proposals
            </button>
          )}
        </div>
      </div>

      {/* Proposal Cards with Circular Real Dish Photos */}
      {filtered.length === 0 ? (
        <p className="py-3 text-center text-xs text-slate-500">
          No recommendations match this quick filter. Switch back to All to see every proposal.
        </p>
      ) : (
        <div className={viewMode === "grid" ? "grid gap-2.5 sm:grid-cols-2" : "space-y-2"}>
          {filtered.slice(0, 6).map((rec) => {
            const busy = addingDishId === rec.dishId;
            const visual = resolveDishImage(rec.dishName, rec.cuisine);
            return (
              <div
                key={`${rec.restaurantId}-${rec.dishId}`}
                className="group flex items-center gap-3 rounded-card border border-slate-200 bg-white p-3 text-xs shadow-surface transition hover:border-twiggy-orange/45 hover:shadow-card"
              >
                <TwiggyImage
                  visual={visual}
                  fill
                  sizes="72px"
                  className="h-16 w-16 shrink-0 rounded-full border-2 border-twiggy-cream shadow-sm"
                  imageClassName="group-hover:scale-105"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="truncate text-sm font-bold text-twiggy-charcoal">
                      {rec.dishName}
                    </h4>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-twiggy-charcoal tabular-nums">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-500" aria-hidden="true" />
                      {formatRating(rec.rating)}
                    </span>
                  </div>

                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                    <Store className="h-3 w-3 shrink-0 text-twiggy-fresh" aria-hidden="true" />
                    <span className="truncate">{rec.restaurantName}</span>
                    <span>·</span>
                    <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">{formatEtaMinutes(rec.estimatedMinutes)}</span>
                  </p>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    <FoodBadge
                      kind={
                        rec.jainFriendly
                          ? "jain"
                          : rec.vegType === "veg"
                            ? "veg"
                            : rec.vegType === "egg"
                              ? "egg"
                              : "nonveg"
                      }
                    />
                    <span className="rounded-full bg-twiggy-mint/60 px-2 py-0.5 font-mono text-[10px] font-bold text-twiggy-forest tabular-nums">
                      #{rec.rank} · {rec.score}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-twiggy-orange tabular-nums">
                      {formatInr(rec.dishPriceInr)}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onAddDish(rec)}
                      aria-label={`Add ${rec.dishName} to cart`}
                      className="inline-flex items-center gap-1 rounded-full bg-twiggy-orange px-3 py-1 text-[11px] font-bold text-white shadow-sm transition hover:bg-twiggy-orange-hover disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      {busy ? "Adding..." : "Add"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
