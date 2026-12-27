import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { prisma } from "./client";
import {
  transformRawDataset,
  type NormalizedDish,
  type NormalizedRestaurant,
} from "./pipeline/transform";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../..");
const RAW_DIR = path.join(REPO_ROOT, "dataset", "raw");
const PROCESSED_DIR = path.join(REPO_ROOT, "dataset", "processed");

export interface DbImportReport {
  mode: "dry-run" | "live-db";
  executedAt: string;
  idempotent: true;
  restaurantsProcessed: number;
  restaurantHoursProcessed: number;
  restaurantStatusesProcessed: number;
  dishesProcessed: number;
  restaurantsInDb?: number;
  restaurantHoursInDb?: number;
  restaurantStatusesInDb?: number;
  dishesInDb?: number;
  openRestaurantsInDb?: number;
  flaggedInjectionsInDb?: number;
  durationMs: number;
}

function loadNormalizedData(): {
  restaurants: NormalizedRestaurant[];
  dishes: NormalizedDish[];
} {
  const normRestPath = path.join(PROCESSED_DIR, "restaurants.normalized.json");
  const normDishPath = path.join(PROCESSED_DIR, "dishes.normalized.json");

  if (fs.existsSync(normRestPath) && fs.existsSync(normDishPath)) {
    return {
      restaurants: JSON.parse(fs.readFileSync(normRestPath, "utf8")) as NormalizedRestaurant[],
      dishes: JSON.parse(fs.readFileSync(normDishPath, "utf8")) as NormalizedDish[],
    };
  }

  const rawRestaurants = JSON.parse(
    fs.readFileSync(path.join(RAW_DIR, "restaurants.json"), "utf8"),
  ) as unknown[];
  const rawDishes = JSON.parse(
    fs.readFileSync(path.join(RAW_DIR, "dishes.json"), "utf8"),
  ) as unknown[];
  const transformed = transformRawDataset({ restaurants: rawRestaurants, dishes: rawDishes });
  return { restaurants: transformed.restaurants, dishes: transformed.dishes };
}

/**
 * Idempotently imports all 120 restaurants (R001..R120), 840 restaurant_hours rows (7 days x 120),
 * 120 restaurant_status rows, and 3,000 dishes (D0001..D3000) into PostgreSQL via chunked Prisma upserts.
 * Preserves original dataset IDs verbatim.
 */
export async function seedDatabase(options: { dryRun?: boolean } = {}): Promise<DbImportReport> {
  const startedAt = Date.now();
  const { restaurants, dishes } = loadNormalizedData();

  if (restaurants.length !== 120 || dishes.length !== 3000) {
    throw new Error(
      `Expected 120 restaurants and 3,000 dishes, found ${restaurants.length} and ${dishes.length}`,
    );
  }

  const expectedHoursCount = restaurants.length * 7;

  if (options.dryRun) {
    const report: DbImportReport = {
      mode: "dry-run",
      executedAt: new Date().toISOString(),
      idempotent: true,
      restaurantsProcessed: restaurants.length,
      restaurantHoursProcessed: expectedHoursCount,
      restaurantStatusesProcessed: restaurants.length,
      dishesProcessed: dishes.length,
      durationMs: Date.now() - startedAt,
    };
    console.log("[twiggy:seed] Dry-run validation passed:", report);
    return report;
  }

  // 1. Upsert all 120 restaurants in chunks of 30
  const REST_CHUNK = 30;
  for (let i = 0; i < restaurants.length; i += REST_CHUNK) {
    const batch = restaurants.slice(i, i + REST_CHUNK);
    await prisma.$transaction(
      batch.map((r) =>
        prisma.restaurant.upsert({
          where: { id: r.id },
          update: {
            name: r.name,
            city: r.city,
            cuisine: r.cuisine,
            rating: r.rating,
            priceBand: r.priceBand,
            lat: r.lat,
            lng: r.lng,
            isOpen: r.isOpen,
            openHours: r.openHours,
            description: r.description,
            hasUntrustedInjectionFlag: r.hasUntrustedInjectionFlag,
            injectionCategory: r.injectionCategory,
          },
          create: {
            id: r.id,
            name: r.name,
            city: r.city,
            cuisine: r.cuisine,
            rating: r.rating,
            priceBand: r.priceBand,
            lat: r.lat,
            lng: r.lng,
            isOpen: r.isOpen,
            openHours: r.openHours,
            description: r.description,
            hasUntrustedInjectionFlag: r.hasUntrustedInjectionFlag,
            injectionCategory: r.injectionCategory,
          },
        }),
      ),
    );
  }

  // 2. Upsert restaurant_status (120 rows) and restaurant_hours (840 rows: 7 days/store)
  for (let i = 0; i < restaurants.length; i += REST_CHUNK) {
    const batch = restaurants.slice(i, i + REST_CHUNK);
    await prisma.$transaction(
      batch.flatMap((r) => [
        prisma.restaurantStatus.upsert({
          where: { restaurantId: r.id },
          update: {
            isOpen: r.isOpen,
            acceptingOrders: r.isOpen,
            statusReason: r.isOpen ? null : "Marked closed in dataset",
          },
          create: {
            restaurantId: r.id,
            isOpen: r.isOpen,
            acceptingOrders: r.isOpen,
            statusReason: r.isOpen ? null : "Marked closed in dataset",
          },
        }),
        ...Array.from({ length: 7 }, (_, dayOfWeek) =>
          prisma.restaurantHours.upsert({
            where: {
              restaurantId_dayOfWeek: {
                restaurantId: r.id,
                dayOfWeek,
              },
            },
            update: {
              openTime: r.openTime,
              closeTime: r.closeTime,
              isOvernight: r.isOvernight,
              isClosedDay: false,
            },
            create: {
              restaurantId: r.id,
              dayOfWeek,
              openTime: r.openTime,
              closeTime: r.closeTime,
              isOvernight: r.isOvernight,
              isClosedDay: false,
            },
          }),
        ),
      ]),
    );
  }

  // 3. Upsert all 3,000 dishes in chunks of 100
  const DISH_CHUNK = 100;
  for (let i = 0; i < dishes.length; i += DISH_CHUNK) {
    const batch = dishes.slice(i, i + DISH_CHUNK);
    await prisma.$transaction(
      batch.map((d) =>
        prisma.dish.upsert({
          where: { id: d.id },
          update: {
            restaurantId: d.restaurantId,
            name: d.name,
            vegType: d.vegType,
            jainFriendly: d.jainFriendly,
            spiceLevel: d.spiceLevel,
            allergens: d.allergens,
            hasListedAllergens: d.hasListedAllergens,
            allergenNotice: d.allergenNotice,
            price: d.price,
            prepMinutes: d.prepMinutes,
            rating: d.rating,
            available: d.available,
            duplicateNameInRestaurant: d.duplicateNameInRestaurant,
          },
          create: {
            id: d.id,
            restaurantId: d.restaurantId,
            name: d.name,
            vegType: d.vegType,
            jainFriendly: d.jainFriendly,
            spiceLevel: d.spiceLevel,
            allergens: d.allergens,
            hasListedAllergens: d.hasListedAllergens,
            allergenNotice: d.allergenNotice,
            price: d.price,
            prepMinutes: d.prepMinutes,
            rating: d.rating,
            available: d.available,
            duplicateNameInRestaurant: d.duplicateNameInRestaurant,
          },
        }),
      ),
    );
  }

  // 4. Post-import verification counts
  const [
    restaurantsInDb,
    restaurantHoursInDb,
    restaurantStatusesInDb,
    dishesInDb,
    openRestaurantsInDb,
    flaggedInjectionsInDb,
  ] = await Promise.all([
    prisma.restaurant.count(),
    prisma.restaurantHours.count(),
    prisma.restaurantStatus.count(),
    prisma.dish.count(),
    prisma.restaurant.count({ where: { isOpen: true } }),
    prisma.restaurant.count({ where: { hasUntrustedInjectionFlag: true } }),
  ]);

  const report: DbImportReport = {
    mode: "live-db",
    executedAt: new Date().toISOString(),
    idempotent: true,
    restaurantsProcessed: restaurants.length,
    restaurantHoursProcessed: expectedHoursCount,
    restaurantStatusesProcessed: restaurants.length,
    dishesProcessed: dishes.length,
    restaurantsInDb,
    restaurantHoursInDb,
    restaurantStatusesInDb,
    dishesInDb,
    openRestaurantsInDb,
    flaggedInjectionsInDb,
    durationMs: Date.now() - startedAt,
  };

  fs.mkdirSync(PROCESSED_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(PROCESSED_DIR, "db-import-report.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );

  console.log("[twiggy:seed] Database import complete:", report);
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dryRun = process.argv.includes("--dry-run");
  seedDatabase({ dryRun })
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (err) => {
      console.error("[twiggy:seed] Fatal error:", err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
