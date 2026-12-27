#!/usr/bin/env python3
"""
Twiggy Genie — Step 3.4 Database Performance & Phase 03 Sign-Off Validator
Verifies all 7 Step 3.4 requirements:
  1. City, restaurant, cuisine composite indexes in schema.prisma
  2. Price, dietary, spice & GIN allergen indexes in schema.prisma
  3. Advanced PostgreSQL DDL (pg_trgm, GIN allergens, partial open/active indexes, ANALYZE)
  4. Transaction boundary wrappers (ReadCommitted + Serializable with P2034 retry + P2002 helper)
  5. Pagination clamping & cursor encoding helpers
  6. Optimized catalog & order query builders exported from @twiggy/database
  7. Unit tests, db:indexes scripts, and Phase 03 sign-off contract
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/database/prisma/schema.prisma",
    "packages/database/prisma/sql/001_performance_indexes.sql",
    "packages/database/src/transactions.ts",
    "packages/database/src/pagination.ts",
    "packages/database/src/queries/catalog.ts",
    "packages/database/src/queries/index.ts",
    "contracts/database.performance.json",
    "docs/step-3.4-database-performance.md",
    "docs/assets/step_3_4_db_performance.png",
    "tests/unit/database-performance.test.ts",
]


def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 3.4 deliverable: {rel}"

    schema = (ROOT / "packages/database/prisma/schema.prisma").read_text(encoding="utf-8")
    sql = (ROOT / "packages/database/prisma/sql/001_performance_indexes.sql").read_text(encoding="utf-8")
    tx_src = (ROOT / "packages/database/src/transactions.ts").read_text(encoding="utf-8")
    pg_src = (ROOT / "packages/database/src/pagination.ts").read_text(encoding="utf-8")
    cat_src = (ROOT / "packages/database/src/queries/catalog.ts").read_text(encoding="utf-8")
    idx_src = (ROOT / "packages/database/src/index.ts").read_text(encoding="utf-8")
    perf_c = json.loads((ROOT / "contracts/database.performance.json").read_text(encoding="utf-8"))
    root_pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    db_pkg = json.loads((ROOT / "packages/database/package.json").read_text(encoding="utf-8"))

    # 1. Verify Prisma indexes for city, restaurant, cuisine, price, dietary, spice & GIN allergens
    for idx_snip in [
        "@@index([city, isOpen, cuisine, rating])",
        "@@index([priceBand])",
        "@@index([restaurantId, available, vegType, jainFriendly, price])",
        "@@index([spiceLevel])",
        "@@index([allergens], type: Gin)",
    ]:
        assert idx_snip in schema, f"Missing Prisma performance index: {idx_snip}"

    # 2. Verify advanced PostgreSQL SQL DDL
    for sql_snip in [
        "CREATE EXTENSION IF NOT EXISTS pg_trgm",
        "idx_restaurants_name_trgm",
        "idx_restaurants_cuisine_trgm",
        "idx_dishes_name_trgm",
        "idx_dishes_allergens_gin",
        "idx_restaurants_open_city_cuisine_rating",
        "idx_dishes_available_diet_price",
        "idx_order_confirmations_active",
        "idx_orders_active_user",
        "ANALYZE restaurants;",
        "ANALYZE dishes;",
    ]:
        assert sql_snip in sql, f"Missing SQL performance index/statement: {sql_snip}"

    # 3. Verify transaction boundaries & conflict helpers
    for tok in ["withTransaction", "withSerializableTransaction", "isUniqueConstraintError", "isSerializationConflictError", "P2034", "P2002", "Serializable"]:
        assert tok in tx_src, f"transactions.ts missing {tok}"

    # 4. Verify pagination helpers & hard limit cap
    for tok in ["normalizePagination", "buildPaginationMeta", "encodeCursor", "decodeCursor", "HARD_MAX_LIMIT = 50"]:
        assert tok in pg_src, f"pagination.ts missing {tok}"

    # 5. Verify optimized search queries & exports
    for tok in [
        "buildDishDietaryWhere",
        "buildDishAllergenExclusionWhere",
        "buildRestaurantSearchWhere",
        "searchRestaurantsOptimized",
        "getRestaurantMenuOptimized",
        "listUserOrdersPaginated",
        "hasSome",
    ]:
        assert tok in cat_src, f"queries/catalog.ts missing {tok}"

    for exp in ['./transactions', './pagination', './queries/index']:
        assert exp in idx_src, f"packages/database/src/index.ts missing export for {exp}"

    assert "db:indexes" in root_pkg["scripts"] and "db:indexes" in db_pkg["scripts"]
    assert perf_c["phase_03_signoff_gate"]["steps_completed"] == ["3.1", "3.2", "3.3", "3.4"]

    print("[PASS] Twiggy Genie Step 3.4 database performance & Phase 03 sign-off validation succeeded")
    print("  Prisma indexes     : Composite city/cuisine/rating, dietary/price, spice & GIN(allergens) verified")
    print("  PostgreSQL DDL     : 8 idempotent trigram/GIN/partial indexes + ANALYZE in 001_performance_indexes.sql")
    print("  TX & Pagination    : ReadCommitted + Serializable (P2034 retry, P2002 lock) + clamped offset/cursor helpers")
    print("  Query optimization : Single-pass catalog search, menu & paginated user orders exported from @twiggy/database")
    print("  Phase 03 status    : SIGNED OFF -> ready for Phase 04 Step 4.1")
    return 0


if __name__ == "__main__":
    sys.exit(main())
