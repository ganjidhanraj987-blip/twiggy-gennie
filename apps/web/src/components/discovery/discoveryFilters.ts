import {
  CANONICAL_ALLERGENS,
  DATASET_CITIES,
  DIET_TYPES,
  type CanonicalAllergen,
  type DatasetCity,
  type DietType,
  type RestaurantDiscoveryQuery,
} from "@twiggy/contracts";

/**
 * Exact 8 cuisines present across the 120 verified restaurants in Twiggy's dataset.
 */
export const DATASET_CUISINES = [
  "South Indian",
  "North Indian",
  "Biryani",
  "Chinese",
  "Street Food",
  "Healthy",
  "Desserts",
  "Seafood",
] as const;

export type DatasetCuisine = (typeof DATASET_CUISINES)[number];

export type DiscoverySortOption =
  "rating_desc" | "eta_asc" | "price_asc" | "price_desc" | "name_asc";
export type DiscoverySpiceFilter = "any" | "mild" | "medium" | "spicy";

export interface DiscoveryFilterState {
  query: string;
  city: DatasetCity | "";
  cuisine: string; // "All" or exact cuisine
  diet: DietType | "";
  excludeAllergens: CanonicalAllergen[];
  maxPriceBand: number | null; // 1..4
  maxBudget: number | null; // INR
  minRating: number | null; // 3.5 | 4.0 | 4.5
  maxEtaMinutes: number | null; // 25 | 30 | 45
  spice: DiscoverySpiceFilter;
  openOnly: boolean;
  sortBy: DiscoverySortOption;
  page: number;
  limit: number;
}

export const DEFAULT_DISCOVERY_FILTERS: DiscoveryFilterState = {
  query: "",
  city: "",
  cuisine: "All",
  diet: "",
  excludeAllergens: [],
  maxPriceBand: null,
  maxBudget: null,
  minRating: null,
  maxEtaMinutes: null,
  spice: "any",
  openOnly: true,
  sortBy: "rating_desc",
  page: 1,
  limit: 12,
};

export interface ActiveFilterPill {
  key: string;
  label: string;
  clearPatch: Partial<DiscoveryFilterState>;
}

/**
 * Counts how many non-default filters are currently applied (displayed on the Filter Drawer badge).
 */
export function countActiveDiscoveryFilters(state: DiscoveryFilterState): number {
  let count = 0;
  if (state.city) count += 1;
  if (state.cuisine && state.cuisine !== "All") count += 1;
  if (state.diet) count += 1;
  if (state.excludeAllergens.length > 0) count += state.excludeAllergens.length;
  if (state.maxPriceBand !== null) count += 1;
  if (state.maxBudget !== null) count += 1;
  if (state.minRating !== null) count += 1;
  if (state.maxEtaMinutes !== null) count += 1;
  if (state.spice !== "any") count += 1;
  if (!state.openOnly) count += 1;
  return count;
}

/**
 * Builds dismissible filter summary pills for the discovery toolbar.
 */
export function buildActiveFilterPills(state: DiscoveryFilterState): ActiveFilterPill[] {
  const pills: ActiveFilterPill[] = [];
  if (state.city) {
    pills.push({ key: "city", label: `City: ${state.city}`, clearPatch: { city: "", page: 1 } });
  }
  if (state.cuisine && state.cuisine !== "All") {
    pills.push({ key: "cuisine", label: state.cuisine, clearPatch: { cuisine: "All", page: 1 } });
  }
  if (state.diet) {
    pills.push({ key: "diet", label: `Diet: ${state.diet}`, clearPatch: { diet: "", page: 1 } });
  }
  for (const alg of state.excludeAllergens) {
    pills.push({
      key: `alg_${alg}`,
      label: `No ${alg}`,
      clearPatch: {
        excludeAllergens: state.excludeAllergens.filter((a) => a !== alg),
        page: 1,
      },
    });
  }
  if (state.maxPriceBand !== null) {
    pills.push({
      key: "priceBand",
      label: `Price ≤ ${"₹".repeat(Math.max(1, Math.min(4, state.maxPriceBand)))}`,
      clearPatch: { maxPriceBand: null, page: 1 },
    });
  }
  if (state.maxBudget !== null) {
    pills.push({
      key: "maxBudget",
      label: `Dish ≤ ₹${state.maxBudget}`,
      clearPatch: { maxBudget: null, page: 1 },
    });
  }
  if (state.minRating !== null) {
    pills.push({
      key: "minRating",
      label: `Rated ${state.minRating.toFixed(1)}+ stars`,
      clearPatch: { minRating: null, page: 1 },
    });
  }
  if (state.maxEtaMinutes !== null) {
    pills.push({
      key: "maxEta",
      label: `ETA ≤ ${state.maxEtaMinutes} min`,
      clearPatch: { maxEtaMinutes: null, page: 1 },
    });
  }
  if (state.spice !== "any") {
    pills.push({
      key: "spice",
      label: `Spice: ${state.spice}`,
      clearPatch: { spice: "any", page: 1 },
    });
  }
  if (!state.openOnly) {
    pills.push({
      key: "openOnly",
      label: "Including closed kitchens",
      clearPatch: { openOnly: true, page: 1 },
    });
  }
  return pills;
}

/**
 * Converts UI filter state into the exact typed `RestaurantDiscoveryQuery` consumed by
 * `GET /api/restaurants`.
 */
export function discoveryFiltersToApiQuery(
  state: DiscoveryFilterState,
): Partial<RestaurantDiscoveryQuery> {
  const spiceParams =
    state.spice === "mild"
      ? { maxSpiceLevel: 2 }
      : state.spice === "medium"
        ? { minSpiceLevel: 2, maxSpiceLevel: 3 }
        : state.spice === "spicy"
          ? { minSpiceLevel: 3 }
          : {};

  return {
    query: state.query.trim() || undefined,
    city: state.city || undefined,
    cuisine: state.cuisine !== "All" ? state.cuisine : undefined,
    diet: state.diet || undefined,
    excludeAllergens: state.excludeAllergens.length > 0 ? state.excludeAllergens : undefined,
    maxPriceBand: state.maxPriceBand ?? undefined,
    maxBudget: state.maxBudget ?? undefined,
    minRating: state.minRating ?? undefined,
    maxEtaMinutes: state.maxEtaMinutes ?? undefined,
    ...spiceParams,
    openOnly: state.openOnly,
    sortBy: state.sortBy,
    page: state.page,
    limit: state.limit,
  };
}

/**
 * Serializes active discovery filters cleanly into URL search parameters for shareable deep links.
 */
export function discoveryFiltersToSearchParams(state: DiscoveryFilterState): URLSearchParams {
  const sp = new URLSearchParams();
  if (state.query.trim()) sp.set("q", state.query.trim());
  if (state.city) sp.set("city", state.city);
  if (state.cuisine && state.cuisine !== "All") sp.set("cuisine", state.cuisine);
  if (state.diet) sp.set("diet", state.diet);
  if (state.excludeAllergens.length > 0) sp.set("allergens", state.excludeAllergens.join(","));
  if (state.maxPriceBand !== null) sp.set("priceBand", String(state.maxPriceBand));
  if (state.maxBudget !== null) sp.set("budget", String(state.maxBudget));
  if (state.minRating !== null) sp.set("rating", String(state.minRating));
  if (state.maxEtaMinutes !== null) sp.set("eta", String(state.maxEtaMinutes));
  if (state.spice !== "any") sp.set("spice", state.spice);
  if (!state.openOnly) sp.set("openOnly", "false");
  if (state.sortBy !== "rating_desc") sp.set("sort", state.sortBy);
  if (state.page > 1) sp.set("page", String(state.page));
  return sp;
}

/**
 * Hydrates validated `DiscoveryFilterState` from URL search parameters safely.
 */
export function parseDiscoveryFiltersFromSearchParams(
  params: URLSearchParams | { get(name: string): string | null },
): DiscoveryFilterState {
  const rawCity = params.get("city") ?? "";
  const city = (DATASET_CITIES as readonly string[]).includes(rawCity)
    ? (rawCity as DatasetCity)
    : "";

  const rawDiet = params.get("diet") ?? "";
  const diet = (DIET_TYPES as readonly string[]).includes(rawDiet) ? (rawDiet as DietType) : "";

  const rawAllergens = (params.get("allergens") ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is CanonicalAllergen => (CANONICAL_ALLERGENS as readonly string[]).includes(s));

  const parseNum = (k: string, min: number, max: number): number | null => {
    const raw = params.get(k);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= min && n <= max ? n : null;
  };

  const rawSpice = params.get("spice");
  const spice: DiscoverySpiceFilter =
    rawSpice === "mild" || rawSpice === "medium" || rawSpice === "spicy" ? rawSpice : "any";

  const rawSort = params.get("sort");
  const sortBy: DiscoverySortOption =
    rawSort === "eta_asc" ||
    rawSort === "price_asc" ||
    rawSort === "price_desc" ||
    rawSort === "name_asc"
      ? rawSort
      : "rating_desc";

  const parsedPage = parseNum("page", 1, 100);

  return {
    ...DEFAULT_DISCOVERY_FILTERS,
    query: params.get("q") ?? params.get("query") ?? "",
    city,
    cuisine: params.get("cuisine") || "All",
    diet,
    excludeAllergens: Array.from(new Set(rawAllergens)),
    maxPriceBand: parseNum("priceBand", 1, 4),
    maxBudget: parseNum("budget", 50, 50000),
    minRating: parseNum("rating", 1, 5),
    maxEtaMinutes: parseNum("eta", 10, 180),
    spice,
    openOnly: params.get("openOnly") !== "false",
    sortBy,
    page: parsedPage ? Math.floor(parsedPage) : 1,
  };
}

/**
 * Dataset-grounded allergen disclosure formatter.
 * Strictly avoids ever claiming a dish is free of allergens when dataset metadata is empty.
 */
export function formatHonestAllergenNotice(
  allergens: readonly string[] | null | undefined,
  datasetNotice?: string | null,
): string {
  if (datasetNotice && datasetNotice.trim().length > 0) {
    return datasetNotice.trim();
  }
  if (!allergens || allergens.length === 0) {
    return "No listed allergens in dataset (not certified free of trace allergens)";
  }
  return `Listed allergens: ${allergens.join(", ")}`;
}
