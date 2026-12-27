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

// 1. Revert test assertions back to original verbatim restaurant names
const revertNames = [
  ["Tiffin Hub 1", "Chaat Hub 1"],
  ["Sweet Junction 7", "Dosa Junction 7"],
  ["Chaat Cafe 77", "Green Cafe 77"],
  ["Tiffin Corner 85", "Sweet Corner 85"],
];
for (const testRel of [
  "tests/e2e/helpers.ts",
  "tests/unit/cart-checkout-ux.test.ts",
  "tests/unit/restaurant-discovery.test.ts",
  "tests/unit/image-library.test.ts",
  "tests/unit/agent-clarification-engine.test.ts",
  "tests/unit/shared-utils.test.ts",
]) {
  if (fs.existsSync(testRel)) {
    patch(testRel, (s) => {
      let out = s;
      for (const [renamed, orig] of revertNames) {
        out = out.split(renamed).join(orig);
      }
      return out;
    });
  }
}

// 2. Add listAllDishes() to packages/commerce/src/menuService.ts (returns ALL 3,000 dishes without dropping duplicates)
patch("packages/commerce/src/menuService.ts", (s) => {
  if (s.includes("export async function listAllDishes")) return s;
  return (
    s.trimEnd() +
    `

export interface AllDishesQuery {
  q?: string;
  city?: string;
  cuisine?: string;
  restaurantId?: string;
  vegType?: string;
  jainOnly?: boolean | string;
  maxPrice?: number | string;
  page?: number | string;
  limit?: number | string;
}

/**
 * Paginated catalog across all 3,000 dataset dishes (D0001..D3000) with restaurant references
 * and zero duplicate-ID omission.
 */
export async function listAllDishes(rawQuery: AllDishesQuery = {}) {
  const page = Math.max(1, Number(rawQuery.page ?? 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(rawQuery.limit ?? 24) || 24));
  const q = rawQuery.q?.trim();
  const maxPrice = rawQuery.maxPrice !== undefined && rawQuery.maxPrice !== "" ? Number(rawQuery.maxPrice) : undefined;
  const jainOnly = rawQuery.jainOnly === true || rawQuery.jainOnly === "true";

  const where: Record<string, unknown> = {};
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { id: { equals: q.toUpperCase() } },
      { restaurant: { name: { contains: q, mode: "insensitive" } } },
    ];
  }
  if (rawQuery.restaurantId) where.restaurantId = rawQuery.restaurantId;
  if (rawQuery.vegType && ["veg", "egg", "nonveg"].includes(rawQuery.vegType)) {
    where.vegType = rawQuery.vegType;
  }
  if (jainOnly) where.jainFriendly = true;
  if (Number.isFinite(maxPrice)) where.price = { lte: maxPrice };

  const restFilter: Record<string, unknown> = {};
  if (rawQuery.city) restFilter.city = rawQuery.city;
  if (rawQuery.cuisine && rawQuery.cuisine !== "All") restFilter.cuisine = rawQuery.cuisine;
  if (Object.keys(restFilter).length > 0) where.restaurant = restFilter;

  const [total, rows] = await Promise.all([
    prisma.dish.count({ where }),
    prisma.dish.findMany({
      where,
      include: {
        restaurant: {
          select: { id: true, name: true, city: true, cuisine: true, isOpen: true, openHours: true, rating: true },
        },
      },
      orderBy: [{ id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return {
    dishes: rows.map((d) => ({
      id: d.id,
      restaurantId: d.restaurantId,
      restaurantName: d.restaurant.name,
      city: d.restaurant.city,
      cuisine: d.restaurant.cuisine,
      restaurantIsOpen: d.restaurant.isOpen,
      name: d.name,
      vegType: d.vegType,
      jainFriendly: d.jainFriendly,
      spiceLevel: d.spiceLevel,
      allergens: d.allergens,
      allergenNotice: d.allergens.length > 0 ? \`Contains \${d.allergens.join(", ")}\` : "No listed allergens in dataset",
      price: d.price,
      prepMinutes: d.prepMinutes,
      rating: d.rating,
      available: d.available,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
`
  );
});

// 3. Expose GET /api/dishes (+ /api/v1/dishes) in apps/api/src/routes/dishes.ts
patch("apps/api/src/routes/dishes.ts", (s) => {
  if (s.includes("listAllDishes")) return s;
  let out = s.replace(
    'import { getDishById } from "@twiggy/commerce";',
    'import { getDishById, listAllDishes, type AllDishesQuery } from "@twiggy/commerce";'
  );
  out = out.replace(
    '    app.get<{ Params: DishParams; Querystring: DishQuery }>(`${prefix}/:id`, { preHandler: [optionalAuth] }, handleGetDishDetail);',
    `    app.get<{ Querystring: AllDishesQuery }>(prefix, { preHandler: [optionalAuth] }, async (request, reply) => {
      const data = await listAllDishes(request.query);
      return reply.status(200).send(data);
    });
    app.get<{ Params: DishParams; Querystring: DishQuery }>(\`\${prefix}/:id\`, { preHandler: [optionalAuth] }, handleGetDishDetail);`
  );
  return out;
});

console.log("[ok] Restored verbatim dataset assertions and added GET /api/dishes for all 3,000 dishes.");
