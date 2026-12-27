import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildDishAllergenExclusionWhere,
  buildDishDietaryWhere,
  buildPaginationMeta,
  buildRestaurantSearchWhere,
  decodeCursor,
  encodeCursor,
  isSerializationConflictError,
  isUniqueConstraintError,
  normalizePagination,
  withSerializableTransaction,
} from "@twiggy/database";

const SQL_INDEX_PATH = path.resolve(
  __dirname,
  "../../packages/database/prisma/sql/001_performance_indexes.sql",
);

describe("Step 3.4 — Database Performance, Indexing, Pagination & Transactions", () => {
  it("clamps pagination bounds safely and builds accurate metadata", () => {
    expect(normalizePagination({ page: -3, limit: 500 })).toEqual({
      page: 1,
      limit: 50,
      skip: 0,
      take: 50,
    });
    expect(normalizePagination({ page: 3, limit: 10 })).toEqual({
      page: 3,
      limit: 10,
      skip: 20,
      take: 10,
    });
    expect(buildPaginationMeta(45, 2, 20)).toEqual({
      page: 2,
      limit: 20,
      total: 45,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });
    expect(buildPaginationMeta(0, 1, 20)).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPrevPage: false,
    });
  });

  it("round-trips base64url keyset cursors and rejects malformed cursors", () => {
    const encoded = encodeCursor({ id: "ord_123", sortValue: "2026-12-23T12:00:00Z" });
    expect(decodeCursor(encoded)).toEqual({ id: "ord_123", sortValue: "2026-12-23T12:00:00Z" });
    expect(decodeCursor("not-valid-base64-json!!!")).toBeNull();
  });

  it("pushes all 4 dietary rules cleanly into index-backed Prisma where clauses", () => {
    expect(buildDishDietaryWhere("jain")).toEqual({ vegType: "veg", jainFriendly: true });
    expect(buildDishDietaryWhere("veg")).toEqual({ vegType: "veg" });
    expect(buildDishDietaryWhere("eggetarian")).toEqual({ vegType: { in: ["veg", "egg"] } });
    expect(buildDishDietaryWhere("nonveg")).toEqual({});
  });

  it("normalizes allergen aliases for GIN-backed array exclusion", () => {
    expect(buildDishAllergenExclusionWhere(["Peanuts", "eggs", "tree nuts"])).toEqual({
      NOT: { allergens: { hasSome: ["egg", "peanut", "tree_nut"] } },
    });
    expect(buildDishAllergenExclusionWhere([])).toEqual({});
  });

  it("builds composite restaurant search where clauses enforcing openOnly by default", () => {
    const where = buildRestaurantSearchWhere({
      city: "Bengaluru",
      cuisine: "South Indian",
      minRating: 4.2,
      diet: "veg",
      excludedAllergens: ["peanuts"],
      maxDishPrice: 300,
      minSpiceLevel: 4,
    });
    expect(where.city).toBe("Bengaluru");
    expect(where.isOpen).toBe(true);
    expect(where.rating).toEqual({ gte: 4.2 });
    expect(where.dishes).toBeDefined();
  });

  it("retries Serializable transactions on Prisma P2034 conflicts and identifies P2002 locks", async () => {
    expect(isUniqueConstraintError({ code: "P2002" })).toBe(true);
    expect(isSerializationConflictError({ code: "P2034" })).toBe(true);

    let attempts = 0;
    const result = await withSerializableTransaction(
      async () => "committed-order",
      { maxRetries: 3 },
      async (cb) => {
        attempts += 1;
        if (attempts < 3) {
          throw { code: "P2034", message: "Write conflict" };
        }
        return cb({} as never);
      },
    );
    expect(result).toBe("committed-order");
    expect(attempts).toBe(3);
  });

  it("ships idempotent PostgreSQL trigram, GIN allergen, and partial performance indexes", () => {
    const sql = fs.readFileSync(SQL_INDEX_PATH, "utf8");
    expect(sql).toContain("CREATE EXTENSION IF NOT EXISTS pg_trgm");
    expect(sql).toContain("idx_dishes_allergens_gin");
    expect(sql).toContain("idx_restaurants_open_city_cuisine_rating");
    expect(sql).toContain("idx_order_confirmations_active");
    expect(sql).toContain("idx_orders_active_user");
  });
});
