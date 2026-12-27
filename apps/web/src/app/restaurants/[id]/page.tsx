"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Info, MapPin, Plus, Search, ShoppingBag, Sparkles, Star } from "lucide-react";
import {
  Alert,
  AppShell,
  Breadcrumb,
  Checkbox,
  DishCard,
  EmptyState,
  FoodBadge,
  Input,
  Modal,
  Select,
  Tabs,
  ToastViewport,
  TwiggyImage,
  formatHonestAllergenNotice,
  type DishCardItem,
  type ToastMessage,
} from "../../../components";
import { useAuth } from "../../../components/auth/AuthProvider";
import {
  formatEtaMinutes,
  formatInr,
  formatPriceBand,
  formatRating,
  resolveDishImage,
  resolveRestaurantImage,
} from "../../../design-system";
import { cartApi, restaurantsApi } from "../../../lib/api";

function stripPortionVariant(name: string): string {
  return name
    .replace(/\s*\((Regular|Large|Combo|Special)\)\s*$/i, "")
    .trim()
    .toLowerCase();
}

function dedupeDishesByExactName(dishes: DishCardItem[]): DishCardItem[] {
  const bestByName = new Map<string, DishCardItem>();
  for (const d of dishes) {
    const key = d.name.trim().toLowerCase();
    const prev = bestByName.get(key);
    if (!prev) {
      bestByName.set(key, d);
      continue;
    }
    const curOk = d.available !== false && d.isEligibleForUser !== false;
    const prevOk = prev.available !== false && prev.isEligibleForUser !== false;
    const curRating = d.rating ?? 0;
    const prevRating = prev.rating ?? 0;
    if (
      (curOk && !prevOk) ||
      (curOk === prevOk &&
        (curRating > prevRating || (curRating === prevRating && d.price < prev.price)))
    ) {
      bestByName.set(key, d);
    }
  }
  return Array.from(bestByName.values());
}

interface MenuCategory {
  id: string;
  name: string;
  dishes: DishCardItem[];
}

export default function RestaurantDetailAndMenuPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user } = useAuth();

  const [restaurant, setRestaurant] = useState<Record<string, unknown> | null>(null);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [etaFormula, setEtaFormula] = useState<string>("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [dishSearch, setDishSearch] = useState("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [eligibleOnly, setEligibleOnly] = useState(false);

  const [selectedDish, setSelectedDish] = useState<DishCardItem | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = (t: Omit<ToastMessage, "id">) => {
    const idStr = `t_${Date.now()}`;
    setToasts((prev) => [...prev, { id: idStr, ...t }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== idStr)), 4000);
  };

  const loadMenu = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await restaurantsApi.getMenu(id).catch(async () => {
        const r = await fetch(`/api/catalog/restaurants/${encodeURIComponent(id)}`);
        if (!r.ok) throw new Error("Could not load restaurant menu.");
        return (await r.json()) as Awaited<ReturnType<typeof restaurantsApi.getMenu>>;
      });
      setRestaurant(data.restaurant as Record<string, unknown>);
      const rawCategories = (data.categories ?? []) as Array<{
        category?: string;
        name?: string;
        slug?: string;
        dishes?: DishCardItem[];
      }>;
      setCategories(
        rawCategories.map((c, idx) => {
          const label = (c.category ?? c.name ?? "Menu Section").trim() || `Section ${idx + 1}`;
          const keyId = (c.slug ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-")) + "-" + idx;
          return {
            id: keyId,
            name: label,
            dishes: dedupeDishesByExactName(Array.isArray(c.dishes) ? c.dishes : []),
          };
        }),
      );
      setEtaFormula(data.etaModel?.formula ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load restaurant menu.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadMenu();
  }, [loadMenu]);

  const handleAddToCart = async (dish: DishCardItem) => {
    setAddingId(dish.id);
    try {
      await cartApi.addItem({ dishId: dish.id, quantity: 1 });
      pushToast({
        variant: "success",
        title: "Added to cart",
        description: `${dish.name} (${formatInr(dish.price)}) added after backend policy check.`,
      });
    } catch (err) {
      pushToast({
        variant: "error",
        title: "Blocked by safety or availability policy",
        description: err instanceof Error ? err.message : "Could not add dish to cart.",
      });
    } finally {
      setAddingId(null);
    }
  };

  const restName = String(restaurant?.name ?? `Kitchen ${id}`);
  const restCuisine = String(restaurant?.cuisine ?? "");
  const restCity = String(restaurant?.city ?? "");
  const isOpen = restaurant?.isOpen !== false;
  const coverVisual = resolveRestaurantImage(id, restCuisine, restName);

  const allDishesFlat = dedupeDishesByExactName(categories.flatMap((c) => c.dishes));
  const signatureCreations = (() => {
    const sorted = [...allDishesFlat]
      .filter((d) => d.available !== false && d.isEligibleForUser !== false)
      .sort((a, b) => (b.rating ?? 4.2) - (a.rating ?? 4.2) || a.price - b.price);
    const seenBase = new Set<string>();
    const picked: DishCardItem[] = [];
    for (const d of sorted) {
      const base = stripPortionVariant(d.name);
      if (seenBase.has(base)) continue;
      seenBase.add(base);
      picked.push(d);
      if (picked.length >= 3) break;
    }
    return picked;
  })();

  const showSignatureSection =
    !loading && !dishSearch.trim() && activeCategory === "all" && signatureCreations.length > 0;
  const signatureIdSet = new Set(showSignatureSection ? signatureCreations.map((d) => d.id) : []);

  const seenDishIdsAcrossCategories = new Set<string>(signatureIdSet);
  const filteredCategories = categories
    .filter((cat) => activeCategory === "all" || cat.id === activeCategory)
    .map((cat) => ({
      ...cat,
      dishes: cat.dishes.filter((d) => {
        if (seenDishIdsAcrossCategories.has(d.id)) return false;
        if (dishSearch.trim() && !d.name.toLowerCase().includes(dishSearch.trim().toLowerCase())) {
          return false;
        }
        if (maxPrice && d.price > Number(maxPrice)) return false;
        if (availableOnly && d.available === false) return false;
        if (eligibleOnly && d.isEligibleForUser === false) return false;
        seenDishIdsAcrossCategories.add(d.id);
        return true;
      }),
    }))
    .filter((cat) => cat.dishes.length > 0);

  return (
    <AppShell activePath="/restaurants" userName={user?.name ?? null}>
      <div className="space-y-6">
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "Restaurants", href: "/restaurants" },
            { label: restName },
          ]}
        />

        {error && (
          <Alert variant="danger" title="Menu Load Failed">
            {error}
          </Alert>
        )}

        {/* Rao's & Co. Inspired Full-Bleed Editorial Cover Hero */}
        <section className="overflow-hidden rounded-twiggy-xl border border-slate-200 bg-white shadow-card">
          <div className="relative min-h-[260px] w-full overflow-hidden bg-twiggy-navy">
            <div className="absolute inset-0">
              <TwiggyImage
                visual={coverVisual}
                fill
                priority
                sizes="100vw"
                className="h-full w-full"
                showRepresentativePill
              />
            </div>
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-twiggy-navy/90 via-twiggy-navy/45 to-black/15" />

            <div className="relative flex min-h-[240px] flex-col justify-between p-6 text-white sm:flex-row sm:items-end sm:p-8">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold backdrop-blur-sm">
                    {restCuisine}
                  </span>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                      isOpen ? "bg-twiggy-mint text-twiggy-forest" : "bg-rose-950 text-rose-100"
                    }`}
                  >
                    {isOpen ? "Open Now" : "Currently Closed"}
                  </span>
                  <span className="rounded-full bg-twiggy-orange/90 px-2.5 py-0.5 text-xs font-bold text-white tabular-nums">
                    {formatPriceBand(Number(restaurant?.priceBand ?? 2))}
                  </span>
                </div>

                <h1 className="mt-3 text-3xl font-extrabold tracking-tight drop-shadow-sm">
                  {restName}
                </h1>
                <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-200 sm:text-sm">
                  {String(restaurant?.description ?? "Freshly prepared regional dishes.")}
                </p>
              </div>

              <div className="mt-4 flex items-center gap-3 tabular-nums sm:mt-0">
                <div className="rounded-twiggy-md bg-white px-4 py-2.5 text-twiggy-charcoal shadow-elevated">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Rating</p>
                  <p className="inline-flex items-center gap-1 text-base font-extrabold">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" />
                    {formatRating(Number(restaurant?.rating ?? 4.3))}
                  </p>
                </div>
                <div className="rounded-twiggy-md bg-white px-4 py-2.5 text-twiggy-charcoal shadow-elevated">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Delivery ETA</p>
                  <p className="inline-flex items-center gap-1 text-base font-extrabold text-twiggy-forest">
                    <Clock className="h-4 w-4 text-twiggy-orange" aria-hidden="true" />
                    {formatEtaMinutes(Number(restaurant?.estimatedMinutes ?? 28))}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-twiggy-cream/60 px-6 py-3.5 text-xs text-slate-700">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <MapPin className="h-4 w-4 text-twiggy-orange" aria-hidden="true" />
              {restCity || "India"}
              {etaFormula ? ` · ${etaFormula}` : ""}
            </span>
            <Link
              href="/cart"
              className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-forest px-3.5 py-1.5 font-bold text-white transition hover:bg-twiggy-forest-hover"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              Review Cart & Checkout →
            </Link>
          </div>
        </section>

        {/* Rao's & Co. Editorial Spotlight: Signature Creations */}
        {showSignatureSection && (
          <section className="space-y-4 rounded-twiggy-xl border border-amber-200/70 bg-twiggy-cream p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-widest text-twiggy-orange">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Signature Creations
                </p>
                <h2 className="mt-0.5 text-xl font-extrabold text-twiggy-charcoal">
                  Our Most Celebrated Dishes
                </h2>
              </div>
              <span className="text-xs text-slate-500">
                Top-rated dishes eligible for your safety profile
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {signatureCreations.map((dish, idx) => {
                const visual = resolveDishImage(dish.name, restCuisine);
                return (
                  <div
                    key={`sig_${dish.id}`}
                    className="group overflow-hidden rounded-card border border-slate-200 bg-white shadow-card"
                  >
                    <div className="relative h-44 w-full overflow-hidden">
                      <TwiggyImage
                        visual={visual}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="h-full w-full"
                        imageClassName="group-hover:scale-105"
                      />
                      <span className="absolute left-3 top-3 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-twiggy-navy">
                        {idx === 0 ? "BESTSELLER" : "SIGNATURE"}
                      </span>
                      <span className="absolute right-3 top-3 rounded-md bg-white/95 px-2 py-0.5 text-xs font-extrabold text-twiggy-charcoal tabular-nums">
                        {formatInr(dish.price)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 p-3.5">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-twiggy-charcoal">
                          {dish.name}
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          {formatEtaMinutes(dish.prepMinutes)} prep
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={addingId === dish.id}
                        onClick={() => void handleAddToCart(dish)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-twiggy-sm bg-twiggy-orange px-3 py-1.5 text-xs font-bold text-white hover:bg-twiggy-orange-hover disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Dataset-Grounded Allergen Transparency Notice */}
        <Alert variant="info" title="Grounded Allergen & Dietary Disclosure">
          Every badge on this menu comes strictly from Twiggy&apos;s verified catalog. When a dish
          displays &ldquo;No listed allergens in dataset&rdquo;, that means none were reported —
          Twiggy never fabricates guarantees about trace allergens.
        </Alert>

        {/* Menu Search & In-Menu Filters */}
        <section
          id="menu"
          className="space-y-4 rounded-twiggy-lg border border-slate-200 bg-white p-5 shadow-surface"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <Input
                value={dishSearch}
                onChange={(e) => setDishSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
                placeholder="Filter dishes in this menu..."
              />
            </div>

            <Select
              aria-label="Filter menu by max price"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              options={[
                { value: "", label: "Any Dish Price" },
                { value: "200", label: "≤ ₹200" },
                { value: "300", label: "≤ ₹300" },
                { value: "500", label: "≤ ₹500" },
              ]}
            />

            <div className="flex items-center gap-3">
              <Checkbox
                label="Available"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
              />
              <Checkbox
                label="My Profile"
                checked={eligibleOnly}
                onChange={(e) => setEligibleOnly(e.target.checked)}
              />
            </div>
          </div>

          {categories.length > 0 && (
            <Tabs
              activeId={activeCategory}
              onChange={setActiveCategory}
              tabs={[
                {
                  id: "all",
                  label: "All Categories",
                  badge: categories.reduce((s, c) => s + c.dishes.length, 0),
                },
                ...categories.map((c) => ({ id: c.id, label: c.name, badge: c.dishes.length })),
              ]}
            />
          )}
        </section>

        {/* Category-Organized Menu Explorer */}
        <section className="space-y-6">
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-44 animate-pulse rounded-card border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : filteredCategories.length === 0 ? (
            <EmptyState
              title="No matching dishes"
              description="Adjust your menu search, price cap, or availability filters to view more dishes."
            />
          ) : (
            filteredCategories.map((cat) => (
              <div key={cat.id} className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h2 className="text-lg font-bold text-twiggy-charcoal">{cat.name}</h2>
                  <span className="text-xs font-semibold text-slate-500 tabular-nums">
                    {cat.dishes.length} dishes
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {cat.dishes.map((dish) => (
                    <div key={dish.id} className="relative flex flex-col">
                      <DishCard
                        dish={dish}
                        cuisine={restCuisine}
                        onAdd={(d) => void handleAddToCart(d)}
                        adding={addingId === dish.id}
                      />
                      <button
                        type="button"
                        onClick={() => setSelectedDish(dish)}
                        className="mt-1.5 inline-flex items-center gap-1 self-end px-2 text-[11px] font-semibold text-slate-500 hover:text-twiggy-forest"
                      >
                        <Info className="h-3 w-3" aria-hidden="true" />
                        Grounded dish specs
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </section>
      </div>

      {/* Dish Details Modal with Real Dish Photo */}
      <Modal
        open={Boolean(selectedDish)}
        onClose={() => setSelectedDish(null)}
        title={selectedDish?.name ?? "Dish Details"}
        description="Verified catalog fields — never interpolated or fabricated."
      >
        {selectedDish && (
          <div className="space-y-4 text-xs">
            <TwiggyImage
              visual={resolveDishImage(selectedDish.name, restCuisine)}
              fill
              sizes="480px"
              className="h-44 w-full rounded-twiggy-md"
              showRepresentativePill
            />
            <div className="flex flex-wrap items-center gap-2">
              <FoodBadge
                kind={
                  selectedDish.jainFriendly
                    ? "jain"
                    : selectedDish.vegType === "veg"
                      ? "veg"
                      : selectedDish.vegType === "egg"
                        ? "egg"
                        : "nonveg"
                }
              />
              <span className="font-bold text-twiggy-charcoal tabular-nums">
                {formatInr(selectedDish.price)}
              </span>
              <span className="text-slate-500 tabular-nums">
                Prep {formatEtaMinutes(selectedDish.prepMinutes)} · Spice {selectedDish.spiceLevel}
                /5
              </span>
            </div>
            <p className="rounded-twiggy-sm bg-twiggy-cream p-3 text-slate-700">
              {formatHonestAllergenNotice(selectedDish.allergens, selectedDish.allergenNotice)}
            </p>
            <button
              type="button"
              disabled={
                selectedDish.available === false || selectedDish.isEligibleForUser === false
              }
              onClick={() => {
                void handleAddToCart(selectedDish);
                setSelectedDish(null);
              }}
              className="w-full rounded-twiggy-sm bg-twiggy-orange py-2.5 text-xs font-bold text-white hover:bg-twiggy-orange-hover disabled:bg-slate-200 disabled:text-slate-500"
            >
              Add to Cart · {formatInr(selectedDish.price)}
            </button>
          </div>
        )}
      </Modal>

      <ToastViewport
        toasts={toasts}
        onDismiss={(tid) => setToasts((prev) => prev.filter((x) => x.id !== tid))}
      />
    </AppShell>
  );
}
