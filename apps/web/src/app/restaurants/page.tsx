"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Clock, MapPin, Search, SlidersHorizontal, Star, UtensilsCrossed } from "lucide-react";
import { DATASET_CITIES, type DatasetCity, type RestaurantDiscoveryItem } from "@twiggy/contracts";
import {
  ActiveFilterPills,
  Alert,
  AppShell,
  Breadcrumb,
  CuisineChipsBar,
  DEFAULT_DISCOVERY_FILTERS,
  DiscoveryFilterDrawer,
  EmptyState,
  Input,
  Pagination,
  RestaurantCard,
  Select,
  TwiggyCinematicLoader,
  TwiggyImage,
  buildActiveFilterPills,
  countActiveDiscoveryFilters,
  discoveryFiltersToApiQuery,
  discoveryFiltersToSearchParams,
  parseDiscoveryFiltersFromSearchParams,
  type DiscoveryFilterState,
  type DiscoverySortOption,
} from "../../components";
import { useAuth } from "../../components/auth/AuthProvider";
import {
  formatEtaMinutes,
  formatInr,
  formatRating,
  resolveDishImage,
  resolveRestaurantImage,
} from "../../design-system";
import { restaurantsApi } from "../../lib/api";

const POPULAR_ORDERS_SHOWCASE = [
  {
    id: "D1894",
    restaurantId: "R076",
    name: "Mutton Biryani (Special)",
    cuisine: "Biryani",
    price: 343,
    eta: "15 min prep",
    rating: "4.7",
  },
  {
    id: "D0446",
    restaurantId: "R018",
    name: "Masala Dosa (Large)",
    cuisine: "South Indian",
    price: 341,
    eta: "30 min prep",
    rating: "4.9",
  },
  {
    id: "D0209",
    restaurantId: "R009",
    name: "Butter Chicken (Special)",
    cuisine: "North Indian",
    price: 409,
    eta: "15 min prep",
    rating: "4.5",
  },
  {
    id: "D2874",
    restaurantId: "R115",
    name: "Veg Hakka Noodles (Combo)",
    cuisine: "Chinese",
    price: 272,
    eta: "25 min prep",
    rating: "4.7",
  },
  {
    id: "D1228",
    restaurantId: "R050",
    name: "Pani Puri",
    cuisine: "Street Food",
    price: 136,
    eta: "20 min prep",
    rating: "4.8",
  },
  {
    id: "D2931",
    restaurantId: "R118",
    name: "Grilled Chicken Bowl (Regular)",
    cuisine: "Healthy",
    price: 338,
    eta: "15 min prep",
    rating: "4.9",
  },
] as const;

export default function RestaurantsListingPage() {
  const { user } = useAuth();

  const [filters, setFilters] = useState<DiscoveryFilterState>(DEFAULT_DISCOVERY_FILTERS);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [restaurants, setRestaurants] = useState<RestaurantDiscoveryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hydratedRef = useRef(false);

  // Hydrate initial filters from URL query string (e.g. /restaurants?city=Hyderabad&cuisine=Biryani)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.toString().length > 0) {
      setFilters(parseDiscoveryFiltersFromSearchParams(sp));
    }
    hydratedRef.current = true;
  }, []);

  // Sync URL query params OUTSIDE React state updaters (prevents Next.js Router setState-in-render error)
  useEffect(() => {
    if (typeof window === "undefined" || !hydratedRef.current) return;
    const sp = discoveryFiltersToSearchParams(filters).toString();
    const url = sp ? `${window.location.pathname}?${sp}` : window.location.pathname;
    if (`${window.location.pathname}${window.location.search}` !== url) {
      window.history.replaceState(null, "", url);
    }
  }, [filters]);

  const updateFilters = useCallback((patch: Partial<DiscoveryFilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      const apiQuery = {
        ...discoveryFiltersToApiQuery(filters),
        ...(filters.city ? {} : { allCities: true }),
      };

      const fetchLocalCatalogFallback = async () => {
        const qs = new URLSearchParams();
        for (const [k, v] of Object.entries(apiQuery)) {
          if (v === undefined || v === null || v === "") continue;
          qs.set(k, Array.isArray(v) ? v.join(",") : String(v));
        }
        const r = await fetch(`/api/catalog/restaurants?${qs.toString()}`);
        if (!r.ok) throw new Error("Local catalog unavailable.");
        return (await r.json()) as {
          restaurants: RestaurantDiscoveryItem[];
          pagination: { total: number; totalPages: number };
        };
      };

      restaurantsApi
        .search(apiQuery)
        .catch(() => fetchLocalCatalogFallback())
        .then((res) => {
          if (!active) return;
          setRestaurants(res.restaurants);
          setTotal(res.pagination.total);
          setTotalPages(Math.max(1, res.pagination.totalPages));
        })
        .catch((err) => {
          if (!active) return;
          setError(err instanceof Error ? err.message : "Could not load restaurants.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [filters]);

  const activeCount = countActiveDiscoveryFilters(filters);
  const pills = buildActiveFilterPills(filters);

  const handleClearPill = (patch: Partial<DiscoveryFilterState>) => {
    updateFilters({ ...patch, page: 1 });
  };

  const resetAllFilters = () => updateFilters({ ...DEFAULT_DISCOVERY_FILTERS });

  const uniqueRestaurants = Array.from(new Map(restaurants.map((r) => [r.id, r])).values());
  const nearbyStrip =
    filters.page === 1 && uniqueRestaurants.length > 3 ? uniqueRestaurants.slice(0, 3) : [];
  const mainGridRestaurants =
    nearbyStrip.length > 0 ? uniqueRestaurants.slice(nearbyStrip.length) : uniqueRestaurants;

  return (
    <AppShell activePath="/restaurants" userName={user?.name ?? null}>
      <div className="space-y-6">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Restaurants" }]} />

        {/* FoodGo-Inspired Location, Search & Filter Header */}
        <section className="rounded-twiggy-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-orange-surface px-3 py-1 text-[11px] font-bold text-twiggy-orange">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {filters.city || "All 6 Indian Cities"} · Live Haversine ETA
              </span>
              <h1 className="mt-2 text-2xl font-bold text-twiggy-charcoal">
                Discover Partner Kitchens
              </h1>
              <p className="mt-1 text-xs text-slate-600">
                Real-time distance-based ETA, verified dietary & allergen filtering, and grounded
                representative food photography across 120 kitchens.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Select
                aria-label="Filter by city"
                value={filters.city}
                onChange={(e) =>
                  updateFilters({ city: e.target.value as DatasetCity | "", page: 1 })
                }
                className="w-40 py-2 text-xs font-semibold"
                options={[
                  { value: "", label: "All Cities" },
                  ...DATASET_CITIES.map((c) => ({ value: c, label: c })),
                ]}
              />

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-2 rounded-twiggy-sm border border-slate-200 bg-twiggy-navy px-4 py-2 text-xs font-bold text-white shadow-surface transition hover:bg-slate-800"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-twiggy-orange" aria-hidden="true" />
                Filters
                {activeCount > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-twiggy-orange px-1.5 text-[10px] font-bold text-white tabular-nums">
                    {activeCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <Input
                value={filters.query}
                onChange={(e) => updateFilters({ query: e.target.value, page: 1 })}
                leftIcon={<Search className="h-4 w-4" />}
                placeholder="Search restaurants or dishes (e.g. biryani, dosa, paneer, gulab jamun)..."
              />
            </div>

            <div className="sm:col-span-4">
              <Select
                aria-label="Sort restaurants"
                value={filters.sortBy}
                onChange={(e) =>
                  updateFilters({ sortBy: e.target.value as DiscoverySortOption, page: 1 })
                }
                options={[
                  { value: "rating_desc", label: "Top Rated" },
                  { value: "eta_asc", label: "Fastest Delivery ETA" },
                  { value: "price_asc", label: "Price: Low to High" },
                  { value: "price_desc", label: "Price: High to Low" },
                ]}
              />
            </div>
          </div>

          {/* Horizontal Cuisine Chips Bar */}
          <div className="mt-4">
            <CuisineChipsBar
              selected={filters.cuisine || "All"}
              onSelect={(cuisine) => updateFilters({ cuisine, page: 1 })}
            />
          </div>

          {/* Removable Active Filter Pills */}
          {pills.length > 0 && (
            <div className="mt-3">
              <ActiveFilterPills
                pills={pills}
                onClearPill={handleClearPill}
                onResetAll={resetAllFilters}
              />
            </div>
          )}
        </section>

        {error && (
          <Alert variant="danger" title="Could not load restaurants">
            {error}
          </Alert>
        )}

        {/* FoodGo Compact Horizontal Strip: Restaurants Nearby */}
        {!loading && nearbyStrip.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-twiggy-charcoal">Restaurants nearby</h2>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                Showing {restaurants.length} of {total} verified kitchens
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {nearbyStrip.map((r) => {
                const visual = resolveRestaurantImage(r.id, r.cuisine, r.name);
                return (
                  <Link
                    key={`nearby_${r.id}`}
                    href={`/restaurants/${r.id}`}
                    className="group flex items-center gap-3 rounded-card border border-slate-200 bg-white p-3 shadow-surface transition hover:border-twiggy-orange/50 hover:shadow-card"
                  >
                    <TwiggyImage
                      visual={visual}
                      fill
                      sizes="64px"
                      className="h-14 w-14 shrink-0 rounded-twiggy-sm"
                      imageClassName="group-hover:scale-105"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate text-sm font-bold text-twiggy-charcoal group-hover:text-twiggy-orange">
                          {r.name}
                        </h3>
                        <span className="shrink-0 rounded-full bg-twiggy-mint px-2 py-0.5 text-[10px] font-bold text-twiggy-forest">
                          Free ≥ ₹499
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-600 tabular-nums">
                        <span className="inline-flex items-center gap-0.5 font-bold text-twiggy-charcoal">
                          <Star
                            className="h-3 w-3 fill-amber-400 text-amber-500"
                            aria-hidden="true"
                          />
                          {formatRating(r.rating)}
                        </span>
                        <span>· {r.cuisine}</span>
                        <span>· {formatEtaMinutes(r.etaMinutes)}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Main Restaurant Photo Cards Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-twiggy-charcoal">All Matching Kitchens</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              Page {filters.page} of {totalPages}
            </span>
          </div>

          {loading ? (
            <TwiggyCinematicLoader
              compact
              title="Discovering open partner kitchens"
              subtitle="Computing real-time Haversine ETAs and dietary eligibility across 6 cities..."
            />
          ) : restaurants.length === 0 ? (
            <EmptyState
              icon={<UtensilsCrossed className="h-6 w-6" />}
              title="No matching kitchens found"
              description="Try widening your ETA, budget, or cuisine filters — Twiggy never relaxes your dietary or allergen safety rules."
              action={
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="rounded-twiggy-sm bg-twiggy-orange px-4 py-2 text-xs font-bold text-white hover:bg-twiggy-orange-hover"
                >
                  Reset all filters
                </button>
              }
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {mainGridRestaurants.map((restaurant) => (
                <RestaurantCard key={restaurant.id} restaurant={restaurant} />
              ))}
            </div>
          )}

          <Pagination
            page={filters.page}
            totalPages={totalPages}
            totalItems={total}
            pageSize={12}
            onPageChange={(nextPage) => updateFilters({ page: nextPage })}
          />
        </section>

        {/* FoodGo 3-Column Popular Orders Photo Grid */}
        <section className="space-y-3 border-t border-slate-200 pt-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-twiggy-charcoal">Popular orders today</h2>
              <p className="text-xs text-slate-500">
                Click any dish to filter partner kitchens serving it right now
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {POPULAR_ORDERS_SHOWCASE.map((dish) => {
              const visual = resolveDishImage(dish.name, dish.cuisine);
              return (
                <button
                  key={dish.name}
                  type="button"
                  onClick={() =>
                    updateFilters({
                      query: dish.name.replace(/\s*\((Regular|Large|Combo|Special)\)\s*$/i, ""),
                      cuisine: dish.cuisine,
                      page: 1,
                    })
                  }
                  className="group overflow-hidden rounded-card border border-slate-200 bg-white text-left shadow-surface transition hover:border-twiggy-orange/50 hover:shadow-card"
                >
                  <div className="relative h-36 w-full overflow-hidden">
                    <TwiggyImage
                      visual={visual}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="h-full w-full"
                      imageClassName="group-hover:scale-105"
                      showRepresentativePill
                    />
                  </div>
                  <div className="p-3.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-bold text-twiggy-charcoal">
                        <Star
                          className="h-3 w-3 fill-amber-400 text-amber-500"
                          aria-hidden="true"
                        />
                        {dish.rating}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {dish.eta}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-bold text-twiggy-charcoal group-hover:text-twiggy-orange">
                        {dish.name}
                      </h3>
                      <span className="text-xs font-extrabold text-twiggy-orange tabular-nums">
                        {formatInr(dish.price)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Accessible Slide-Over Filter Drawer */}
      <DiscoveryFilterDrawer
        open={drawerOpen}
        filters={filters}
        totalMatched={total}
        onClose={() => setDrawerOpen(false)}
        onChange={(patch) => updateFilters({ ...patch, page: 1 })}
        onReset={resetAllFilters}
      />
    </AppShell>
  );
}
