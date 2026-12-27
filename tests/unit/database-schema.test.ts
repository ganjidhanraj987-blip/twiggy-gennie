import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SCHEMA_PATH = path.resolve(__dirname, "../../packages/database/prisma/schema.prisma");

const REQUIRED_SQL_TABLES = [
  "users",
  "user_profiles",
  "user_addresses",
  "restaurants",
  "dishes",
  "restaurant_hours",
  "restaurant_status",
  "carts",
  "cart_items",
  "orders",
  "order_items",
  "order_status_events",
  "order_confirmations",
  "conversations",
  "messages",
  "user_preferences",
  "evaluation_runs",
  "evaluation_results",
];

describe("Step 3.3 — 18-Table Prisma Schema Invariants", () => {
  const schemaText = fs.readFileSync(SCHEMA_PATH, "utf8");

  it("maps all 18 roadmap PostgreSQL tables explicitly via @@map", () => {
    for (const table of REQUIRED_SQL_TABLES) {
      expect(schemaText).toContain(`@@map("${table}")`);
    }
  });

  it("enforces atomic single-use confirmation lock and junction unique constraints", () => {
    expect(schemaText).toMatch(/confirmationId\s+String\s+@unique/);
    expect(schemaText).toContain("@@unique([cartId, dishId])");
    expect(schemaText).toContain("@@unique([restaurantId, dayOfWeek])");
    expect(schemaText).toContain("@@unique([userId, category, value])");
    expect(schemaText).toContain("@@unique([runId, scenarioCode])");
  });

  it("defines all 4 dietary classifications and all 6 order lifecycle statuses", () => {
    expect(schemaText).toMatch(
      /enum Diet\s*\{[\s\S]*veg[\s\S]*jain[\s\S]*eggetarian[\s\S]*nonveg[\s\S]*\}/,
    );
    expect(schemaText).toMatch(
      /enum OrderStatus\s*\{[\s\S]*PLACED[\s\S]*ACCEPTED[\s\S]*PREPARING[\s\S]*OUT_FOR_DELIVERY[\s\S]*DELIVERED[\s\S]*CANCELLED[\s\S]*\}/,
    );
  });
});
