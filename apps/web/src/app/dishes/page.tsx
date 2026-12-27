"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, Search, SlidersHorizontal, Store, UtensilsCrossed } from "lucide-react";
import { DATASET_CITIES } from "@twiggy/contracts";
import {
  Alert,
  AppShell,
  Breadcrumb,
  DishCard,
  Pagination,
  ToastViewport,
  type ToastMessage,
} from "../../components";
import { useAuth } from "../../components/auth/AuthProvider";
import { DATASET_CUISINES } from "../../components/discovery/discoveryFilters";
import { cartApi, dishesApi, type CatalogDishItem } from "../../lib/api";

export default function AllDishesCatalogPage() {
  const { user } = useAuth();
  const [dishes, setDishes] = useState<CatalogDishItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [catalogStats, setCatalogStats] = useState({ totalDishes: 3000, totalRestaurants: 120 });

  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [cuisine, setCuisine] = useState("All");
  const [vegFilter, setVegFilter] = useState<"all" | "veg" | "jain" | "egg" | "nonveg">("all");
  const [maxPrice, setMaxPrice] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [uniqueOnly, setUniqueOnly] = useState(false);
  const [sortBy, setSortBy] = useState("rating_desc");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((t: Omit<ToastMessage, "id">) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, ...t }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 3500);
  }, []);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        q: q.trim() || undefined,
        city: city || undefined,
        cuisine: cuisine !== "All" ? cuisine : undefined,
        vegType:
          vegFilter === "veg" || vegFilter === "egg" || vegFilter === "nonveg"
            ? vegFilter
            : undefined,
        jainOnly: vegFilter === "jain" ? true : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        openOnly: openOnly || undefined,
        uniqueOnly: uniqueOnly || undefined,
        sortBy,
        page,
        limit: 48,
      };
      const res = await dishesApi.list(params).catch(async () => {
        const qs = new URLSearchParams();
        for (const [k, v] of Object.entries(params)) {
          if (v === undefined || v === null || v === "" || v === false) continue;
          qs.set(k, String(v));
        }
        const r = await fetch(`/api/catalog/dishes?${qs.toString()}`);
        if (!r.ok) throw new Error("Could not load dishes catalog.");
        return (await r.json()) as Awaited<ReturnType<typeof dishesApi.list>>;
      });
      setDishes(res.dishes);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
      setCatalogStats({
        totalDishes: res.stats.totalDishesInCatalog,
        totalRestaurants: res.stats.totalRestaurantsInCatalog,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load dishes catalog.");
    } finally {
      setLoading(false);
    }
  }, [q, city, cuisine, vegFilter, maxPrice, openOnly, uniqueOnly, sortBy, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchCatalog();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchCatalog]);

  const handleAddToCart = async (dish: CatalogDishItem) => {
    setAddingId(dish.id);
    try {
      await cartApi.addItem({
        dishId: dish.id,
        quantity: 1,
        replaceCartOnRestaurantMismatch: true,
      });
      pushToast({
        variant: "success",
        title: "Added to cart",
        description: `${dish.name} from ${dish.restaurant.name} added to your cart.`,
      });
    } catch (err) {
      pushToast({
        variant: "error",
        title: "Could not add dish",
        description:
          err instanceof Error ? err.message : "Sign in first to add dishes to your cart.",
      });
    } finally {
      setAddingId(null);
    }
  };

  return (
    <AppShell activePath="/dishes" userName={user?.name ?? null}>
      <div className="space-y-6 pb-8">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "All Dishes" }]} />

        <header className="rounded-twiggy-xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-orange-surface px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-twiggy-orange tabular-nums">
                <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden="true" />
                {catalogStats.totalDishes.toLocaleString("en-IN")} DISHES ?{" "}
                {catalogStats.totalRestaurants} KITCHENS ? 6 CITIES
              </span>
              <h1 className="mt-2.5 text-2xl font-extrabold text-twiggy-charcoal sm:text-3xl">
                All Dishes Catalog
              </h1>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                Browse every dish from the complete dataset with real photography, grounded dietary
                and allergen disclosures, and instant cart ordering.
              </p>
            </div>

            <div className="rounded-twiggy-md border border-slate-200 bg-twiggy-cream px-4 py-2.5 text-right tabular-nums">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Matching Dishes
              </p>
              <p className="text-xl font-extrabold text-twiggy-forest">
                {total.toLocaleString("en-IN")}
              </p>
            </div>
          </div>

          {/* Search & Filter Controls */}
          <div className="mt-5 grid gap-3 md:grid-cols-12">
            <div className="flex items-center gap-2 rounded-twiggy-sm border border-slate-200 bg-twiggy-cream/60 px-3 py-2 md:col-span-4">
              <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search dosa, biryani, pav bhaji, paneer, restaurant..."
                className="w-full bg-transparent text-xs text-twiggy-charcoal placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by city"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setPage(1);
              }}
              className="rounded-twiggy-sm border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-twiggy-charcoal md:col-span-2"
            >
              <option value="">All 6 Cities</option>
              {DATASET_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by diet"
              value={vegFilter}
              onChange={(e) => {
                setVegFilter(e.target.value as "all" | "veg" | "jain" | "egg" | "nonveg");
                setPage(1);
              }}
              className="rounded-twiggy-sm border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-twiggy-charcoal md:col-span-2"
            >
              <option value="all">All Diets</option>
              <option value="veg">Veg Only</option>
              <option value="jain">Jain-Friendly</option>
              <option value="egg">Eggetarian</option>
              <option value="nonveg">Non-Veg</option>
            </select>

            <input
              type="number"
              min={50}
              max={2000}
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              placeholder="Max ? price"
              aria-label="Maximum dish price in INR"
              className="rounded-twiggy-sm border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-twiggy-charcoal tabular-nums md:col-span-2"
            />

            <select
              aria-label="Sort dishes"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="rounded-twiggy-sm border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-twiggy-charcoal md:col-span-2"
            >
              <option value="rating_desc">Top Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="prep_asc">Fastest Prep</option>
            </select>
          </div>

          {/* Cuisine Chips + Open Only */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {["All", ...DATASET_CUISINES].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCuisine(c);
                    setPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    cuisine === c
                      ? "bg-twiggy-forest text-white"
                      : "border border-slate-200 bg-twiggy-cream text-slate-700 hover:bg-twiggy-mint"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={uniqueOnly}
                  onChange={(e) => {
                    setUniqueOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-twiggy-forest"
                />
                Hide duplicate names per kitchen
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={openOnly}
                  onChange={(e) => {
                    setOpenOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-twiggy-forest"
                />
                <SlidersHorizontal className="h-3.5 w-3.5 text-twiggy-fresh" aria-hidden="true" />
                Open kitchens only
              </label>
            </div>
          </div>
        </header>

        {error && (
          <Alert variant="danger" title="Catalog Load Error">
            {error}
          </Alert>
        )}

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="h-44 animate-pulse rounded-card border border-slate-200 bg-white p-4"
              />
            ))}
          </div>
        ) : dishes.length === 0 ? (
          <div className="rounded-twiggy-xl border border-slate-200 bg-white p-10 text-center shadow-card">
            <p className="text-base font-bold text-twiggy-charcoal">No matching dishes found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search term, city, or price filter.
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {dishes.map((dish) => (
                <div key={dish.id} className="flex flex-col">
                  <div className="mb-1.5 flex items-center justify-between px-1 text-[11px] text-slate-500">
                    <Link
                      href={`/restaurants/${dish.restaurant.id}`}
                      className="inline-flex items-center gap-1 font-bold text-twiggy-forest hover:underline"
                    >
                      <Store className="h-3 w-3 text-twiggy-orange" aria-hidden="true" />
                      {dish.restaurant.name}
                    </Link>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      {dish.restaurant.city} ? {dish.restaurant.cuisine}
                    </span>
                  </div>
                  <DishCard
                    dish={dish}
                    cuisine={dish.restaurant.cuisine}
                    adding={addingId === dish.id}
                    onAdd={() => void handleAddToCart(dish)}
                    className="flex-1"
                  />
                </div>
              ))}
            </div>

            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={total}
              pageSize={48}
              onPageChange={(next) => {
                setPage(next);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          </>
        )}
      </div>

      <ToastViewport
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((x) => x.id !== id))}
      />
    </AppShell>
  );
}
