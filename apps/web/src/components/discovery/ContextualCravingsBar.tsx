"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Cloud,
  CloudRain,
  Clock,
  Moon,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  ThermometerSnowflake,
  Wind,
} from "lucide-react";
import type {
  ContextualDishRecommendation,
  ContextualSuggestionResponse,
  TimeOfDaySlot,
  WeatherCondition,
} from "@twiggy/contracts";
import { formatEtaMinutes, formatInr, resolveDishImage } from "../../design-system";
import { restaurantsApi } from "../../lib/api";
import { TwiggyImage } from "../media/TwiggyImage";

const WEATHER_OPTIONS: ReadonlyArray<{
  id: WeatherCondition;
  label: string;
  icon: typeof Sun;
}> = [
  { id: "rainy", label: "Rainy", icon: CloudRain },
  { id: "hot", label: "Hot", icon: Sun },
  { id: "cool", label: "Cool", icon: ThermometerSnowflake },
  { id: "cloudy", label: "Cloudy", icon: Cloud },
  { id: "pleasant", label: "Pleasant", icon: Wind },
];

const TIME_OPTIONS: ReadonlyArray<{
  id: TimeOfDaySlot;
  label: string;
  icon: typeof Sunrise;
}> = [
  { id: "breakfast", label: "Breakfast", icon: Sunrise },
  { id: "lunch", label: "Lunch", icon: Sun },
  { id: "evening_snack", label: "Evening", icon: Sunset },
  { id: "dinner", label: "Dinner", icon: Moon },
  { id: "late_night", label: "Late Night", icon: Clock },
];

function detectLocalSlot(): TimeOfDaySlot {
  const h = new Date().getHours();
  if (h >= 6 && h < 11) return "breakfast";
  if (h >= 11 && h < 16) return "lunch";
  if (h >= 16 && h < 19) return "evening_snack";
  if (h >= 19 && h < 23) return "dinner";
  return "late_night";
}

function buildFallbackSuggestions(
  city: string,
  weather: WeatherCondition,
  timeOfDay: TimeOfDaySlot,
): ContextualDishRecommendation[] {
  const byWeather: Record<
    WeatherCondition,
    Array<{ name: string; cuisine: string; price: number; reason: string }>
  > = {
    rainy: [
      {
        name: "Pav Bhaji (Special)",
        cuisine: "Street Food",
        price: 114,
        reason: "Piping-hot buttered comfort for rainy weather",
      },
      {
        name: "Hyderabadi Chicken Biryani (Combo)",
        cuisine: "Biryani",
        price: 409,
        reason: "Aromatic spiced dum biryani for monsoon cravings",
      },
      {
        name: "Veg Manchurian (Combo)",
        cuisine: "Chinese",
        price: 228,
        reason: "Steaming Indo-Chinese favourite on wet evenings",
      },
    ],
    hot: [
      {
        name: "Quinoa Salad (Large)",
        cuisine: "Healthy",
        price: 483,
        reason: "Crisp, light grain bowl for warm afternoons",
      },
      {
        name: "Idli Sambar (Combo)",
        cuisine: "South Indian",
        price: 272,
        reason: "Light steamed South Indian comfort",
      },
      {
        name: "Rasmalai (Large)",
        cuisine: "Desserts",
        price: 124,
        reason: "Chilled saffron dessert to beat the heat",
      },
    ],
    cool: [
      {
        name: "Paneer Butter Masala (Combo)",
        cuisine: "North Indian",
        price: 341,
        reason: "Rich warming curry for breezy weather",
      },
      {
        name: "Dal Makhani",
        cuisine: "North Indian",
        price: 286,
        reason: "Slow-simmered velvety winter comfort",
      },
      {
        name: "Gulab Jamun (Regular)",
        cuisine: "Desserts",
        price: 148,
        reason: "Warm cardamom-syrup mithai",
      },
    ],
    cloudy: [
      {
        name: "Mysore Masala Dosa (Regular)",
        cuisine: "South Indian",
        price: 272,
        reason: "Crisp savory dosa for overcast skies",
      },
      {
        name: "Veg Hakka Noodles (Combo)",
        cuisine: "Chinese",
        price: 272,
        reason: "Wok-tossed noodles with crisp veggies",
      },
      {
        name: "Pani Puri",
        cuisine: "Street Food",
        price: 136,
        reason: "Tangy evening chaat platter",
      },
    ],
    pleasant: [
      {
        name: "Mutton Biryani (Special)",
        cuisine: "Biryani",
        price: 343,
        reason: "All-weather chef signature",
      },
      {
        name: "Masala Dosa (Large)",
        cuisine: "South Indian",
        price: 341,
        reason: "Freshly griddled crisp dosa",
      },
      {
        name: "Chilli Paneer",
        cuisine: "Chinese",
        price: 184,
        reason: "Top-rated wok-tossed classic",
      },
    ],
  };

  return byWeather[weather].map((item, idx) => ({
    dishId: `ctx_${weather}_${idx}`,
    dishName: item.name,
    restaurantId: `R00${idx + 1}`,
    restaurantName: `${city} Partner Kitchen`,
    city,
    cuisine: item.cuisine,
    price: item.price,
    rating: 4.7,
    estimatedMinutes: 22 + idx * 3,
    vegType: item.name.toLowerCase().includes("chicken") ? "nonveg" : "veg",
    jainFriendly: false,
    spiceLevel: weather === "hot" ? 1 : 3,
    allergens: [],
    allergenNotice: "No listed allergens in dataset",
    contextScore: 92 - idx * 3,
    contextReason: `${item.reason} · ${timeOfDay.replace("_", " ")}`,
    geniePrompt: `Suggest ${item.name} in ${city} for ${weather} ${timeOfDay.replace("_", " ")} under ₹300`,
  }));
}

export function ContextualCravingsBar({
  city = "Bengaluru",
  compact = false,
  onSelectPrompt,
}: {
  city?: string;
  compact?: boolean;
  onSelectPrompt?: (prompt: string) => void;
}) {
  const [weather, setWeather] = useState<WeatherCondition>("rainy");
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDaySlot>("evening_snack");
  const [data, setData] = useState<ContextualSuggestionResponse | null>(null);

  useEffect(() => {
    setTimeOfDay(detectLocalSlot());
  }, []);

  useEffect(() => {
    let active = true;
    restaurantsApi
      .contextual({ city, weather, timeOfDay, limit: compact ? 3 : 4 })
      .then((res) => {
        if (active && res.suggestions.length > 0) setData(res);
      })
      .catch(() => {
        if (active) setData(null);
      });
    return () => {
      active = false;
    };
  }, [city, weather, timeOfDay, compact]);

  const items =
    data && data.suggestions.length > 0
      ? data.suggestions.slice(0, compact ? 3 : 4)
      : buildFallbackSuggestions(city, weather, timeOfDay);

  return (
    <section
      aria-label="Weather and Time-of-Day Smart Suggestions"
      className="rounded-twiggy-xl border border-orange-200/80 bg-gradient-to-br from-white via-twiggy-cream to-twiggy-orange-surface/40 p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-orange-surface px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-twiggy-orange">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Weather & Time-of-Day Contextual Picks
          </span>
          <h3 className="mt-1 text-base font-bold text-twiggy-charcoal">
            {data?.headline ??
              `Smart ${timeOfDay.replace("_", " ")} picks for ${weather} weather in ${city}`}
          </h3>
        </div>

        {/* Interactive Weather & Time Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {WEATHER_OPTIONS.map((w) => {
            const Icon = w.icon;
            const active = weather === w.id;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setWeather(w.id)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  active
                    ? "bg-twiggy-navy text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-twiggy-orange"
                }`}
              >
                <Icon className="h-3 w-3 text-twiggy-orange" aria-hidden="true" />
                {w.label}
              </button>
            );
          })}
          <span className="mx-1 hidden h-4 w-px bg-slate-200 sm:inline-block" />
          {TIME_OPTIONS.map((t) => {
            const Icon = t.icon;
            const active = timeOfDay === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTimeOfDay(t.id)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "bg-twiggy-forest text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-twiggy-forest"
                }`}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className={`mt-3.5 grid gap-3 ${compact ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4"}`}
      >
        {items.map((item) => {
          const visual = resolveDishImage(item.dishName, item.cuisine);
          return (
            <div
              key={`${item.restaurantId}-${item.dishId}`}
              className="flex items-center gap-3 rounded-card border border-slate-200 bg-white p-3 shadow-surface transition hover:border-twiggy-orange/50"
            >
              <TwiggyImage
                visual={visual}
                fill
                sizes="64px"
                className="h-14 w-14 shrink-0 rounded-full border border-slate-100"
              />
              <div className="min-w-0 flex-1">
                <h4 className="truncate text-xs font-bold text-twiggy-charcoal">{item.dishName}</h4>
                <p className="mt-0.5 line-clamp-1 text-[10px] text-slate-500">
                  {item.contextReason}
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-twiggy-orange tabular-nums">
                    {formatInr(item.price)} · {formatEtaMinutes(item.estimatedMinutes)}
                  </span>
                  {onSelectPrompt ? (
                    <button
                      type="button"
                      onClick={() => onSelectPrompt(item.geniePrompt)}
                      className="rounded-full bg-twiggy-forest px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-twiggy-forest-hover"
                    >
                      Ask Genie
                    </button>
                  ) : (
                    <Link
                      href={`/genie`}
                      className="rounded-full bg-twiggy-forest px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-twiggy-forest-hover"
                    >
                      Ask Genie
                    </Link>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
