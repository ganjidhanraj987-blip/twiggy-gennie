'use client';

import React from "react";
import Link from "next/link";
import { Clock, MapPin, Star } from "lucide-react";
import type { RestaurantDiscoveryItem } from "@twiggy/contracts";
import {
  formatEtaMinutes,
  formatInr,
  formatPriceBand,
  formatRating,
  getCuisineVisualTheme,
  resolveRestaurantImage,
} from "../../design-system";
import { cn } from "../../lib/utils";
import { TwiggyImage } from "../media/TwiggyImage";
import { MotionCard } from "../motion/TwiggyMotion";
import { FoodBadge } from "./FoodBadge";

export interface RestaurantCardProps {
  restaurant: RestaurantDiscoveryItem;
  href?: string;
  onSelect?: (restaurant: RestaurantDiscoveryItem) => void;
  className?: string;
}

/**
 * Step 9.2 + Chat 1 Upgrade — Editorial Consumer Restaurant Card with real Next.js optimized
 * food photography (`600×400`), Framer Motion lift, honest representative photo caption,
 * Lucide Star ratings, and dataset-grounded Haversine ETA.
 */
export function RestaurantCard({
  restaurant,
  href,
  onSelect,
  className,
}: RestaurantCardProps) {
  const theme = getCuisineVisualTheme(restaurant.cuisine);
  const visual = resolveRestaurantImage(restaurant.id, restaurant.cuisine, restaurant.name);
  const targetHref = href ?? `/restaurants/${restaurant.id}`;

  const content = (
    <MotionCard
      disableHoverLift={!restaurant.isOpen}
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-card border border-slate-200/90 bg-white shadow-card transition-shadow hover:shadow-elevated",
        !restaurant.isOpen && "opacity-75 grayscale-[25%]",
        className,
      )}
    >
      <div className="relative h-44 w-full overflow-hidden">
        <TwiggyImage
          visual={visual}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="h-full w-full"
          imageClassName="group-hover:scale-105"
          showRepresentativePill
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-twiggy-navy/85 via-twiggy-navy/20 to-black/25" />

        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-twiggy-navy/75 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
            {theme.badgeLabel}
          </span>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-sm",
              restaurant.isOpen
                ? "bg-white/95 text-twiggy-forest"
                : "bg-rose-950/90 text-rose-100",
            )}
          >
            {restaurant.isOpen ? "Open now" : "Closed"}
          </span>
        </div>

        <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 text-white">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold leading-tight drop-shadow-sm">
              {restaurant.name}
            </h3>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-white/90">
              <MapPin className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
              <span className="truncate">
                {restaurant.city} · {restaurant.cuisine}
              </span>
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-twiggy-charcoal shadow-sm tabular-nums">
            <Star className="h-3 w-3 fill-amber-400 text-amber-500" aria-hidden="true" />
            {formatRating(restaurant.rating)}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
            {restaurant.description}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {restaurant.hasUntrustedInjectionFlag && (
              <FoodBadge kind="sanitized" label="Catalog Sanitized" />
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-twiggy-orange-surface px-2.5 py-0.5 text-[11px] font-semibold text-twiggy-orange tabular-nums">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {formatEtaMinutes(restaurant.etaMinutes)}
            </span>
            <span className="rounded-full bg-twiggy-cream px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
              {formatPriceBand(restaurant.priceBand)}
            </span>
            {restaurant.startingPrice > 0 && (
              <span className="rounded-full bg-twiggy-mint/70 px-2.5 py-0.5 text-[11px] font-semibold text-twiggy-forest tabular-nums">
                From {formatInr(restaurant.startingPrice)}
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
          <span className="text-slate-500 tabular-nums">
            {restaurant.distanceKm} km · {restaurant.openHours}
          </span>
          <span className="font-bold text-twiggy-orange group-hover:underline">
            Explore menu →
          </span>
        </div>
      </div>
    </MotionCard>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(restaurant)}
        className="block w-full text-left"
      >
        {content}
      </button>
    );
  }

  return (
    <Link href={targetHref} className="block h-full">
      {content}
    </Link>
  );
}
