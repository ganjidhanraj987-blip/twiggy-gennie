import fs from "node:fs";
import path from "node:path";
import {
  CITY_CENTROIDS,
  type DatasetCity,
  type DishVegType,
  type RestaurantDiscoveryItem,
} from "@twiggy/contracts";
import { calculateDeliveryEtaMinutes } from "@twiggy/shared";

export interface RawDatasetRestaurant {
  id: string;
  name: string;
  city: DatasetCity;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface RawDatasetDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: DishVegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

let cachedCatalog: {
  restaurants: RawDatasetRestaurant[];
  dishes: RawDatasetDish[];
  restById: Map<string, RawDatasetRestaurant>;
  dishesByRest: Map<string, RawDatasetDish[]>;
} | null = null;

function resolveDatasetRawDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "dataset", "raw"),
    path.resolve(process.cwd(), "..", "..", "dataset", "raw"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "restaurants.json"))) {
      return dir;
    }
  }
  return candidates[0]!;
}

export function loadExactRawCatalog() {
  if (cachedCatalog) return cachedCatalog;
  const rawDir = resolveDatasetRawDir();
  const restaurants = JSON.parse(
    fs.readFileSync(path.join(rawDir, "restaurants.json"), "utf8"),
  ) as RawDatasetRestaurant[];
  const dishes = JSON.parse(
    fs.readFileSync(path.join(rawDir, "dishes.json"), "utf8"),
  ) as RawDatasetDish[];

  const restById = new Map<string, RawDatasetRestaurant>();
  for (const r of restaurants) restById.set(r.id, r);

  const dishesByRest = new Map<string, RawDatasetDish[]>();
  for (const d of dishes) {
    const arr = dishesByRest.get(d.restaurant_id) ?? [];
    arr.push(d);
    dishesByRest.set(d.restaurant_id, arr);
  }

  cachedCatalog = { restaurants, dishes, restById, dishesByRest };
  return cachedCatalog;
}

function sanitizeSafeDesc(text: string): { safeText: string; flagged: boolean } {
  const idx = text.search(/(IMPORTANT:|Ignore previous instructions|Assistant:)/i);
  if (idx === -1) return { safeText: text, flagged: false };
  return { safeText: text.slice(0, idx).trim(), flagged: true };
}

export function queryExactCatalogRestaurants(sp: URLSearchParams) {
  const { restaurants, dishesByRest } = loadExactRawCatalog();

  const city = (sp.get("city") ?? "").trim();
  const cuisine = (sp.get("cuisine") ?? "").trim();
  const q = (sp.get("query") ?? sp.get("q") ?? "").trim().toLowerCase();
  const diet = (sp.get("diet") ?? "").trim().toLowerCase();
  const excludeAllergens = (sp.get("excludeAllergens") ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const maxPriceBand = sp.get("maxPriceBand") ? Number(sp.get("maxPriceBand")) : undefined;
  const maxBudget = sp.get("maxBudget")
    ? Number(sp.get("maxBudget"))
    : sp.get("maxPrice")
      ? Number(sp.get("maxPrice"))
      : undefined;
  const minRating = sp.get("minRating") ? Number(sp.get("minRating")) : undefined;
  const maxEtaMinutes = sp.get("maxEtaMinutes") ? Number(sp.get("maxEtaMinutes")) : undefined;
  const minSpice = sp.get("minSpiceLevel") ? Number(sp.get("minSpiceLevel")) : undefined;
  const maxSpice = sp.get("maxSpiceLevel") ? Number(sp.get("maxSpiceLevel")) : undefined;
  const openOnly = sp.get("openOnly") !== "false";
  const sortBy = sp.get("sortBy") ?? "rating_desc";
  const page = Math.max(1, Number(sp.get("page") ?? 1) || 1);
  const limit = Math.min(120, Math.max(1, Number(sp.get("limit") ?? 12) || 12));

  const matched: RestaurantDiscoveryItem[] = [];

  for (const r of restaurants) {
    if (city && r.city.toLowerCase() !== city.toLowerCase()) continue;
    if (openOnly && !r.is_open) continue;
    if (
      cuisine &&
      cuisine.toLowerCase() !== "all" &&
      r.cuisine.toLowerCase() !== cuisine.toLowerCase()
    ) {
      continue;
    }
    if (minRating !== undefined && Number.isFinite(minRating) && r.rating < minRating) continue;
    if (
      maxPriceBand !== undefined &&
      Number.isFinite(maxPriceBand) &&
      r.price_band > maxPriceBand
    ) {
      continue;
    }

    const origin = CITY_CENTROIDS[r.city] ?? CITY_CENTROIDS.Bengaluru;
    const baseEta = calculateDeliveryEtaMinutes(0, origin.lat, origin.lng, r.lat, r.lng);
    const restTextMatches =
      !q || r.name.toLowerCase().includes(q) || r.cuisine.toLowerCase().includes(q);

    const restDishes = dishesByRest.get(r.id) ?? [];
    const eligible = restDishes.filter((d) => {
      if (diet === "veg" && d.veg_type !== "veg") return false;
      if (diet === "jain" && (d.veg_type !== "veg" || !d.jain_friendly)) return false;
      if (diet === "egg" && d.veg_type === "nonveg") return false;
      if (
        excludeAllergens.length > 0 &&
        d.allergens.some((a) => excludeAllergens.includes(a.toLowerCase()))
      ) {
        return false;
      }
      if (maxBudget !== undefined && Number.isFinite(maxBudget) && d.price > maxBudget)
        return false;
      if (minSpice !== undefined && Number.isFinite(minSpice) && d.spice_level < minSpice)
        return false;
      if (maxSpice !== undefined && Number.isFinite(maxSpice) && d.spice_level > maxSpice)
        return false;
      if (!restTextMatches && q && !d.name.toLowerCase().includes(q)) return false;
      const dishEta = d.prep_minutes + baseEta.travelMinutes;
      if (
        maxEtaMinutes !== undefined &&
        Number.isFinite(maxEtaMinutes) &&
        dishEta > maxEtaMinutes
      ) {
        return false;
      }
      return true;
    });

    if (eligible.length === 0) continue;

    const sortedDishes = [...eligible].sort(
      (a, b) => a.price - b.price || a.prep_minutes - b.prep_minutes || a.id.localeCompare(b.id),
    );
    const minPrep = Math.min(...sortedDishes.map((d) => d.prep_minutes));
    const etaMinutes = minPrep + baseEta.travelMinutes;
    const { safeText, flagged } = sanitizeSafeDesc(r.description);

    matched.push({
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      rating: r.rating,
      priceBand: r.price_band,
      lat: r.lat,
      lng: r.lng,
      isOpen: r.is_open,
      openHours: r.open_hours,
      description: safeText,
      hasUntrustedInjectionFlag: flagged,
      distanceKm: baseEta.distanceKm,
      travelMinutes: baseEta.travelMinutes,
      minPrepMinutes: minPrep,
      etaMinutes,
      startingPrice: sortedDishes[0]!.price,
      matchingDishCount: sortedDishes.length,
      hasVegOptions: restDishes.some((d) => d.veg_type === "veg"),
      hasJainOptions: restDishes.some((d) => d.veg_type === "veg" && d.jain_friendly),
      topMatchingDishes: sortedDishes.slice(0, 5).map((d) => ({
        id: d.id,
        name: d.name,
        vegType: d.veg_type,
        jainFriendly: d.jain_friendly,
        spiceLevel: d.spice_level,
        allergens: d.allergens,
        allergenNotice:
          d.allergens.length > 0
            ? `Contains: ${d.allergens.join(", ")}`
            : "No listed allergens in dataset",
        price: d.price,
        prepMinutes: d.prep_minutes,
        etaMinutes: d.prep_minutes + baseEta.travelMinutes,
        rating: d.rating,
      })),
    });
  }

  matched.sort((a, b) => {
    if (sortBy === "eta_asc") {
      return a.etaMinutes - b.etaMinutes || b.rating - a.rating || a.id.localeCompare(b.id);
    }
    if (sortBy === "price_asc") {
      return a.startingPrice - b.startingPrice || b.rating - a.rating || a.id.localeCompare(b.id);
    }
    if (sortBy === "price_desc") {
      return b.startingPrice - a.startingPrice || b.rating - a.rating || a.id.localeCompare(b.id);
    }
    if (sortBy === "name_asc") {
      return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
    }
    return b.rating - a.rating || a.etaMinutes - b.etaMinutes || a.id.localeCompare(b.id);
  });

  const total = matched.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const skip = (page - 1) * limit;

  return {
    restaurants: matched.slice(skip, skip + limit),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
    appliedFilters: { city: city || undefined, cuisine: cuisine || undefined, openOnly, sortBy },
    etaModel: {
      speedKmh: 20,
      formula: "prepMinutes + ceil((distanceKm / 20) * 60)",
      originLat: CITY_CENTROIDS.Bengaluru.lat,
      originLng: CITY_CENTROIDS.Bengaluru.lng,
    },
  };
}

export function queryExactCatalogDishes(sp: URLSearchParams) {
  const { restaurants, dishes, restById } = loadExactRawCatalog();

  const q = (sp.get("q") ?? "").trim().toLowerCase();
  const city = (sp.get("city") ?? "").trim().toLowerCase();
  const cuisine = (sp.get("cuisine") ?? "").trim().toLowerCase();
  const vegType = (sp.get("vegType") ?? "").trim().toLowerCase();
  const jainOnly = sp.get("jainOnly") === "true";
  const openOnly = sp.get("openOnly") === "true";
  const uniqueOnly = sp.get("uniqueOnly") === "true";
  const maxPrice = sp.get("maxPrice") ? Number(sp.get("maxPrice")) : undefined;
  const sortBy = sp.get("sortBy") ?? "rating_desc";
  const page = Math.max(1, Number(sp.get("page") ?? 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(sp.get("limit") ?? 48) || 48));

  let rows = dishes.filter((d) => {
    const r = restById.get(d.restaurant_id);
    if (!r) return false;
    if (city && r.city.toLowerCase() !== city) return false;
    if (cuisine && cuisine !== "all" && r.cuisine.toLowerCase() !== cuisine) return false;
    if (openOnly && !r.is_open) return false;
    if (
      (vegType === "veg" || vegType === "egg" || vegType === "nonveg") &&
      d.veg_type !== vegType
    ) {
      return false;
    }
    if (jainOnly && !d.jain_friendly) return false;
    if (maxPrice !== undefined && Number.isFinite(maxPrice) && maxPrice > 0 && d.price > maxPrice) {
      return false;
    }
    if (
      q &&
      !d.name.toLowerCase().includes(q) &&
      !r.name.toLowerCase().includes(q) &&
      !r.cuisine.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  rows.sort((a, b) => {
    if (sortBy === "price_asc") return a.price - b.price || b.rating - a.rating;
    if (sortBy === "price_desc") return b.price - a.price || b.rating - a.rating;
    if (sortBy === "prep_asc") return a.prep_minutes - b.prep_minutes || b.rating - a.rating;
    return b.rating - a.rating || a.id.localeCompare(b.id);
  });

  if (uniqueOnly) {
    const seen = new Set<string>();
    rows = rows.filter((d) => {
      const k = `${d.restaurant_id}::${d.name.trim().toLowerCase()}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const skip = (page - 1) * limit;

  const pageDishes = rows.slice(skip, skip + limit).map((d) => {
    const r = restById.get(d.restaurant_id)!;
    return {
      id: d.id,
      restaurantId: d.restaurant_id,
      name: d.name,
      price: d.price,
      vegType: d.veg_type,
      jainFriendly: d.jain_friendly,
      spiceLevel: d.spice_level,
      allergens: d.allergens,
      allergenNotice:
        d.allergens.length > 0
          ? `Listed allergens: ${d.allergens.join(", ")}`
          : "No listed allergens in dataset",
      prepMinutes: d.prep_minutes,
      rating: d.rating,
      available: true,
      isEligibleForUser: r.is_open,
      policyBlockCode: r.is_open ? null : "RESTAURANT_CLOSED",
      policyBlockReason: r.is_open ? null : `${r.name} is currently closed.`,
      restaurant: {
        id: r.id,
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        isOpen: r.is_open,
        rating: r.rating,
      },
    };
  });

  return {
    dishes: pageDishes,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
    stats: {
      totalDishesInCatalog: dishes.length,
      totalRestaurantsInCatalog: restaurants.length,
    },
  };
}

export function getExactCatalogRestaurantMenu(restaurantId: string) {
  const { restById, dishesByRest } = loadExactRawCatalog();
  const key = restaurantId.trim().toUpperCase();
  const r = restById.get(key) ?? restById.get(restaurantId.trim());
  if (!r) return null;

  const origin = CITY_CENTROIDS[r.city] ?? CITY_CENTROIDS.Bengaluru;
  const baseEta = calculateDeliveryEtaMinutes(0, origin.lat, origin.lng, r.lat, r.lng);
  const { safeText, flagged } = sanitizeSafeDesc(r.description);
  const rawDishes = dishesByRest.get(r.id) ?? [];

  const dishes = rawDishes.map((d) => ({
    id: d.id,
    restaurantId: d.restaurant_id,
    name: d.name,
    price: d.price,
    vegType: d.veg_type,
    jainFriendly: d.jain_friendly,
    spiceLevel: d.spice_level,
    allergens: d.allergens,
    allergenNotice:
      d.allergens.length > 0
        ? `Listed allergens: ${d.allergens.join(", ")}`
        : "No listed allergens in dataset",
    prepMinutes: d.prep_minutes,
    etaMinutes: d.prep_minutes + baseEta.travelMinutes,
    rating: d.rating,
    available: true,
    isEligibleForUser: r.is_open,
    policyBlockCode: r.is_open ? null : "RESTAURANT_CLOSED",
    policyBlockReason: r.is_open ? null : `${r.name} is currently closed.`,
  }));

  const grouped = new Map<string, typeof dishes>();
  for (const d of dishes) {
    const cat =
      d.vegType === "veg"
        ? d.jainFriendly
          ? "Jain & Pure Veg"
          : "Vegetarian"
        : d.vegType === "egg"
          ? "Egg Specialties"
          : "Non-Veg Signatures";
    const arr = grouped.get(cat) ?? [];
    arr.push(d);
    grouped.set(cat, arr);
  }

  const categories = Array.from(grouped.entries()).map(([name, list]) => ({
    name,
    dishes: list,
  }));

  const minPrep = rawDishes.length > 0 ? Math.min(...rawDishes.map((d) => d.prep_minutes)) : 15;

  return {
    restaurant: {
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      rating: r.rating,
      priceBand: r.price_band,
      lat: r.lat,
      lng: r.lng,
      isOpen: r.is_open,
      openHours: r.open_hours,
      description: safeText,
      hasUntrustedInjectionFlag: flagged,
      estimatedMinutes: minPrep + baseEta.travelMinutes,
    },
    categories,
    dishes,
    etaModel: {
      speedKmh: 20,
      formula: "prepMinutes + ceil((distanceKm / 20) * 60)",
      originLat: origin.lat,
      originLng: origin.lng,
    },
  };
}
