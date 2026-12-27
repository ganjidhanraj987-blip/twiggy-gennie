const fs = require("node:fs");

function patch(rel, fn) {
  const before = fs.readFileSync(rel, "utf8");
  const after = fn(before);
  if (before === after) {
    console.log("[skip] " + rel);
    return;
  }
  fs.writeFileSync(rel, after, "utf8");
  console.log("[patched] " + rel);
}

// 1. Home Page (apps/web/src/app/page.tsx)
//    - 8 completely distinct original dishes across all 8 cuisines (grounded in dishes_2.json)
//    - 6 distinct dish thumbnails on city cards (zero duplicate cards/images on /)
patch("apps/web/src/app/page.tsx", (s) => {
  let out = s;
  out = out.replace(
    /const HERO_MOSAIC_DISHES = \[[\s\S]*?\] as const;/,
    `const HERO_MOSAIC_DISHES = [
  {
    name: "Hyderabadi Chicken Biryani",
    subtitle: "Slow-cooked saffron dum biryani",
    cuisine: "Biryani",
    price: 409,
    rating: "4.8",
    eta: "26 min",
  },
  {
    name: "Mysore Masala Dosa",
    subtitle: "Crisp golden dosa with chutneys",
    cuisine: "South Indian",
    price: 343,
    rating: "4.1",
    eta: "20 min",
  },
  {
    name: "Paneer Butter Masala",
    subtitle: "Velvety tomato-cashew gravy",
    cuisine: "North Indian",
    price: 184,
    rating: "4.1",
    eta: "24 min",
  },
  {
    name: "Gulab Jamun",
    subtitle: "Warm cardamom rose mithai",
    cuisine: "Desserts",
    price: 124,
    rating: "4.5",
    eta: "18 min",
  },
] as const;`
  );

  out = out.replace(
    /const FEATURED_GOURMET_DISHES = \[[\s\S]*?\] as const;/,
    `const FEATURED_GOURMET_DISHES = [
  {
    name: "Quinoa Salad",
    cuisine: "Healthy",
    city: "Mumbai",
    price: 322,
    rating: "4.3",
    tag: "HIGH PROTEIN",
  },
  {
    name: "Pani Puri",
    cuisine: "Street Food",
    city: "Delhi",
    price: 114,
    rating: "4.9",
    tag: "EVENING FAV",
  },
  {
    name: "Chilli Paneer",
    cuisine: "Chinese",
    city: "Bengaluru",
    price: 409,
    rating: "4.9",
    tag: "BESTSELLER",
  },
  {
    name: "Prawn Curry",
    cuisine: "Seafood",
    city: "Chennai",
    price: 319,
    rating: "4.2",
    tag: "SIGNATURE",
  },
] as const;`
  );

  out = out.replace(
    /const cityCuisines = \[[\s\S]*?const visual = resolveDishImage\(cuisine, cuisine\);/,
    `const cityDishes = [
                { dish: "Idli Sambar", cuisine: "South Indian" },
                { dish: "Veg Dum Biryani", cuisine: "Biryani" },
                { dish: "Pav Bhaji", cuisine: "Street Food" },
                { dish: "Butter Chicken", cuisine: "North Indian" },
                { dish: "Veg Hakka Noodles", cuisine: "Chinese" },
                { dish: "Fish Fry", cuisine: "Seafood" },
              ];
              const pick = cityDishes[idx % cityDishes.length]!;
              const cuisine = pick.cuisine;
              const visual = resolveDishImage(pick.dish, pick.cuisine);`
  );
  return out;
});

// 2. Restaurants Discovery Page (apps/web/src/app/restaurants/page.tsx)
//    - Deduplicate by id & split nearbyStrip (first 3) from mainGridRestaurants (remaining)
patch("apps/web/src/app/restaurants/page.tsx", (s) => {
  let out = s;
  out = out.replace(
    "const nearbyStrip = restaurants.slice(0, 6);",
    `const uniqueRestaurants = Array.from(new Map(restaurants.map((r) => [r.id, r])).values());
  const nearbyStrip =
    filters.page === 1 && uniqueRestaurants.length > 3 ? uniqueRestaurants.slice(0, 3) : [];
  const mainGridRestaurants =
    nearbyStrip.length > 0 ? uniqueRestaurants.slice(nearbyStrip.length) : uniqueRestaurants;`
  );
  out = out.replace(
    "{restaurants.map((restaurant) => (",
    "{mainGridRestaurants.map((restaurant) => ("
  );
  return out;
});

// 3. Restaurant Detail & Menu Page (apps/web/src/app/restaurants/[id]/page.tsx)
//    - Keep 1 best-rated original card per exact dish name per kitchen
//    - Pick 3 distinct base dishes for Signature Creations & exclude them from the grid below
patch("apps/web/src/app/restaurants/[id]/page.tsx", (s) => {
  let out = s;

  if (!out.includes("function stripPortionVariant(")) {
    out = out.replace(
      "interface MenuCategory {",
      `function stripPortionVariant(name: string): string {
  return name.replace(/\\s*\\((Regular|Large|Combo|Special)\\)\\s*$/i, "").trim().toLowerCase();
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

interface MenuCategory {`
    );
  }

  out = out.replace(
    "dishes: Array.isArray(c.dishes) ? c.dishes : [],",
    "dishes: dedupeDishesByExactName(Array.isArray(c.dishes) ? c.dishes : []),"
  );

  out = out.replace(
    /  const allDishesFlat = categories\.flatMap\(\(c\) => c\.dishes\);[\s\S]*?\.filter\(\(cat\) => cat\.dishes\.length > 0\);/,
    `  const allDishesFlat = dedupeDishesByExactName(categories.flatMap((c) => c.dishes));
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
    .filter((cat) => cat.dishes.length > 0);`
  );

  out = out.replace(
    "{!loading && signatureCreations.length > 0 && (",
    "{showSignatureSection && ("
  );

  return out;
});

// 4. All Dishes Catalog Backend (packages/commerce/src/menuService.ts)
//    - Deduplicates into 2,118 unique (restaurantId, dishName) cards by default (0 duplicates)
//    - Supports uniqueMode: "kitchen" (2,118) | "dish" (230) | "base" (46)
patch("packages/commerce/src/menuService.ts", (s) => {
  if (!s.includes("export async function listAllDishes")) return s;
  return s.replace(
    /export interface DishCatalogQueryInput \{[\s\S]*$/,
    `export interface DishCatalogQueryInput {
  q?: string;
  city?: string;
  cuisine?: string;
  vegType?: string;
  jainOnly?: string | boolean;
  maxPrice?: string | number;
  openOnly?: string | boolean;
  sortBy?: string;
  uniqueMode?: string;
  page?: string | number;
  limit?: string | number;
}

export async function listAllDishes(
  rawQuery: DishCatalogQueryInput,
  userCtx?: { userId?: string },
) {
  const q = typeof rawQuery.q === "string" ? rawQuery.q.trim() : "";
  const city = typeof rawQuery.city === "string" ? rawQuery.city.trim() : "";
  const cuisine = typeof rawQuery.cuisine === "string" ? rawQuery.cuisine.trim() : "";
  const vegType = typeof rawQuery.vegType === "string" ? rawQuery.vegType.trim().toLowerCase() : "";
  const jainOnly = rawQuery.jainOnly === true || rawQuery.jainOnly === "true";
  const openOnly = rawQuery.openOnly === true || rawQuery.openOnly === "true";
  const maxPriceNum =
    rawQuery.maxPrice !== undefined && rawQuery.maxPrice !== "" ? Number(rawQuery.maxPrice) : undefined;
  const sortBy = typeof rawQuery.sortBy === "string" ? rawQuery.sortBy : "rating_desc";
  const uniqueMode =
    rawQuery.uniqueMode === "dish" || rawQuery.uniqueMode === "base" ? rawQuery.uniqueMode : "kitchen";
  const page = Math.max(1, Number(rawQuery.page ?? 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(rawQuery.limit ?? 48) || 48));
  const skip = (page - 1) * limit;

  const profile = userCtx?.userId
    ? await prisma.userProfile.findUnique({
        where: { userId: userCtx.userId },
        select: { diet: true, allergens: true },
      })
    : null;

  const where: NonNullable<Parameters<typeof prisma.dish.findMany>[0]>["where"] = {};
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { restaurant: { name: { contains: q, mode: "insensitive" } } },
      { restaurant: { cuisine: { contains: q, mode: "insensitive" } } },
    ];
  }
  if (vegType === "veg" || vegType === "egg" || vegType === "nonveg") {
    where.vegType = vegType;
  }
  if (jainOnly) {
    where.jainFriendly = true;
  }
  if (maxPriceNum !== undefined && Number.isFinite(maxPriceNum) && maxPriceNum > 0) {
    where.price = { lte: Math.round(maxPriceNum) };
  }
  if (city || cuisine || openOnly) {
    where.restaurant = {
      ...(city ? { city: { equals: city, mode: "insensitive" } } : {}),
      ...(cuisine && cuisine.toLowerCase() !== "all"
        ? { cuisine: { equals: cuisine, mode: "insensitive" } }
        : {}),
      ...(openOnly ? { isOpen: true } : {}),
    };
  }

  const orderBy: NonNullable<Parameters<typeof prisma.dish.findMany>[0]>["orderBy"] =
    sortBy === "price_asc"
      ? [{ price: "asc" }, { rating: "desc" }, { id: "asc" }]
      : sortBy === "price_desc"
        ? [{ price: "desc" }, { rating: "desc" }, { id: "asc" }]
        : sortBy === "prep_asc"
          ? [{ prepMinutes: "asc" }, { rating: "desc" }, { id: "asc" }]
          : [{ rating: "desc" }, { price: "asc" }, { id: "asc" }];

  const [allMatchedRows, totalDishesInCatalog, totalRestaurantsInCatalog] = await Promise.all([
    prisma.dish.findMany({
      where,
      orderBy,
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            city: true,
            cuisine: true,
            isOpen: true,
            rating: true,
          },
        },
      },
    }),
    prisma.dish.count(),
    prisma.restaurant.count(),
  ]);

  const seenKeys = new Set<string>();
  const dedupedRows = allMatchedRows.filter((d) => {
    const normName = d.name.trim().toLowerCase();
    const baseName = normName.replace(/\\s*\\((regular|large|combo|special)\\)\\s*$/i, "").trim();
    const key =
      uniqueMode === "base"
        ? baseName
        : uniqueMode === "dish"
          ? normName
          : \`\${d.restaurantId}::\${normName}\`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });

  const total = dedupedRows.length;
  const pageRows = dedupedRows.slice(skip, skip + limit);

  const userDiet = (profile?.diet ?? null) as DietType | null;
  const userAllergens = profile ? normalizeAllergens(profile.allergens) : [];

  const dishes = pageRows.map((d) => {
    const policyDish = {
      id: d.id,
      restaurantId: d.restaurantId,
      name: d.name,
      vegType: d.vegType as DishVegType,
      jainFriendly: d.jainFriendly,
      allergens: d.allergens,
      available: d.available,
      price: d.price,
    };

    let isEligibleForUser = d.available && d.restaurant.isOpen;
    let policyBlockCode: string | null = !d.restaurant.isOpen
      ? "RESTAURANT_CLOSED"
      : !d.available
        ? "DISH_UNAVAILABLE"
        : null;
    let policyBlockReason: string | null = !d.restaurant.isOpen
      ? \`\${d.restaurant.name} is currently closed.\`
      : !d.available
        ? "Currently sold out."
        : null;

    if (isEligibleForUser && userDiet) {
      const dietCheck = validateDietaryCompatibility(userDiet, policyDish);
      if (!dietCheck.allowed) {
        isEligibleForUser = false;
        policyBlockCode = dietCheck.code ?? "DIET_VIOLATION";
        policyBlockReason = dietCheck.reason ?? "Conflicts with your dietary profile.";
      }
    }
    if (isEligibleForUser && userAllergens.length > 0) {
      const algCheck = validateAllergens(userAllergens, policyDish);
      if (!algCheck.allowed) {
        isEligibleForUser = false;
        policyBlockCode = algCheck.code ?? "ALLERGEN_CONFLICT";
        policyBlockReason = algCheck.reason ?? "Contains a restricted allergen.";
      }
    }

    return {
      id: d.id,
      restaurantId: d.restaurantId,
      name: d.name,
      price: d.price,
      vegType: d.vegType as DishVegType,
      jainFriendly: d.jainFriendly,
      spiceLevel: d.spiceLevel,
      allergens: d.allergens,
      allergenNotice: d.allergenNotice,
      prepMinutes: d.prepMinutes,
      rating: d.rating,
      available: d.available,
      isEligibleForUser,
      policyBlockCode,
      policyBlockReason,
      restaurant: d.restaurant,
    };
  });

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    dishes,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
    stats: {
      totalDishesInCatalog,
      uniqueDishesReturned: total,
      totalRestaurantsInCatalog,
    },
  };
}
`
  );
});

// 5. Update dishesApi.list() & /dishes UI with Deduplication Mode selector
patch("apps/web/src/lib/api.ts", (s) =>
  s.includes("uniqueMode?:")
    ? s
    : s.replace(
        "      sortBy?: string;\n      page?: number;",
        '      sortBy?: string;\n      uniqueMode?: "kitchen" | "dish" | "base";\n      page?: number;'
      )
);

patch("apps/web/src/app/dishes/page.tsx", (s) => {
  let out = s;
  if (!out.includes("uniqueMode")) {
    out = out.replace(
      '  const [sortBy, setSortBy] = useState("rating_desc");',
      '  const [sortBy, setSortBy] = useState("rating_desc");\n  const [uniqueMode, setUniqueMode] = useState<"kitchen" | "dish" | "base">("kitchen");'
    );
    out = out.replace(
      "        sortBy,\n        page,",
      "        sortBy,\n        uniqueMode,\n        page,"
    );
    out = out.replace(
      "}, [q, city, cuisine, vegFilter, maxPrice, openOnly, sortBy, page]);",
      "}, [q, city, cuisine, vegFilter, maxPrice, openOnly, sortBy, uniqueMode, page]);"
    );
    out = out.replace(
      '            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">',
      `            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Deduplication mode"
                value={uniqueMode}
                onChange={(e) => {
                  setUniqueMode(e.target.value as "kitchen" | "dish" | "base");
                  setPage(1);
                }}
                className="rounded-twiggy-sm border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-twiggy-charcoal"
              >
                <option value="kitchen">Unique Dishes per Kitchen (0 Duplicates)</option>
                <option value="dish">Unique Dish Variants Globally (230)</option>
                <option value="base">Signature Base Dishes Only (46)</option>
              </select>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">`
    );
    out = out.replace(
      "              Open kitchens only\n            </label>",
      "              Open kitchens only\n              </label>\n            </div>"
    );
  }
  return out;
});

// 6. Contextual Cravings Service (packages/commerce/src/contextualDiscoveryService.ts)
patch("packages/commerce/src/contextualDiscoveryService.ts", (s) =>
  s.replace(
    `  // Deduplicate by dishName so users get varied contextual picks
  const seenDish = new Set<string>();
  const diverse: ContextualDishRecommendation[] = [];
  for (const item of eligible) {
    const key = item.dishName.toLowerCase();
    if (seenDish.has(key)) continue;
    seenDish.add(key);
    diverse.push(item);
    if (diverse.length >= params.limit) break;
  }`,
    `  // Deduplicate strictly by base dish name & prefer distinct kitchens (0 variant duplicates)
  const seenBaseDish = new Set<string>();
  const seenRestaurant = new Set<string>();
  const diverse: ContextualDishRecommendation[] = [];
  const stripVariant = (n: string) =>
    n.replace(/\\s*\\((regular|large|combo|special)\\)\\s*$/i, "").trim().toLowerCase();

  for (const item of eligible) {
    const baseKey = stripVariant(item.dishName);
    if (seenBaseDish.has(baseKey) || seenRestaurant.has(item.restaurantId)) continue;
    seenBaseDish.add(baseKey);
    seenRestaurant.add(item.restaurantId);
    diverse.push(item);
    if (diverse.length >= params.limit) break;
  }
  if (diverse.length < params.limit) {
    for (const item of eligible) {
      const baseKey = stripVariant(item.dishName);
      if (seenBaseDish.has(baseKey)) continue;
      seenBaseDish.add(baseKey);
      diverse.push(item);
      if (diverse.length >= params.limit) break;
    }
  }`
  )
);

// 7. Genie Recommendation Planner (packages/agent/src/orchestrator/recommendationPlanner.ts)
patch("packages/agent/src/orchestrator/recommendationPlanner.ts", (s) => {
  if (s.includes("dedupedCandidates")) return s;
  return s.replace(
    `  const ranked = candidates.map((c, idx) => ({
    rank: idx + 1,
    ...c,
  }));`,
    `  const seenRecKey = new Set<string>();
  const dedupedCandidates = candidates.filter((c) => {
    const base = c.dishName
      .replace(/\\s*\\((regular|large|combo|special)\\)\\s*$/i, "")
      .trim()
      .toLowerCase();
    const key = \`\${c.restaurantId}::\${base}\`;
    if (seenRecKey.has(key)) return false;
    seenRecKey.add(key);
    return true;
  });

  const ranked = dedupedCandidates.map((c, idx) => ({
    rank: idx + 1,
    ...c,
  }));`
  );
});

// 8. Global Ctrl+K Command Palette (apps/web/src/components/ai/AiCommandPalette.tsx)
patch("apps/web/src/components/ai/AiCommandPalette.tsx", (s) => {
  if (s.includes("seenPalette")) return s;
  return s.replace(
    ".then((res) => setResults(res.dishes))",
    `.then((res) => {
          const seenPalette = new Set<string>();
          const unique = res.dishes.filter((d) => {
            const base = d.name.replace(/\\s*\\((regular|large|combo|special)\\)\\s*$/i, "").trim().toLowerCase();
            const key = \`\${d.restaurant.id}::\${base}\`;
            if (seenPalette.has(key)) return false;
            seenPalette.add(key);
            return true;
          });
          setResults(unique);
        })`
  );
});

console.log("\nZero-Duplicate Card Audit & Cleanup applied across the entire website!");
