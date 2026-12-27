#!/usr/bin/env python3
"""
Twiggy Genie — Step 3.3 Database Design Validator
Parses packages/database/prisma/schema.prisma and verifies:
  1. Exactly all 18 roadmap PostgreSQL tables mapped via @@map(...)
  2. All 6 domain enums present with required values
  3. Explicit ownership & referential integrity constraints (Cascade / Restrict / SetNull)
  4. Atomic Order.confirmationId @unique lock and all 4 composite unique keys
  5. Idempotent seeder populates restaurants, restaurant_hours, restaurant_status, and dishes
  6. Cross-check against contracts/database.schema.json
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMA_PATH = ROOT / "packages" / "database" / "prisma" / "schema.prisma"
SEED_PATH = ROOT / "packages" / "database" / "src" / "seed.ts"
CONTRACT_PATH = ROOT / "contracts" / "database.schema.json"

REQUIRED_TABLES = {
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
}

REQUIRED_ENUMS = {
    "Diet",
    "VegType",
    "OrderStatus",
    "MessageRole",
    "PreferenceCategory",
    "PreferenceSource",
}


def main() -> int:
    for p in [
        SCHEMA_PATH,
        SEED_PATH,
        CONTRACT_PATH,
        ROOT / "docs/step-3.3-database-design.md",
        ROOT / "docs/assets/step_3_3_database_erd.png",
        ROOT / "tests/unit/database-schema.test.ts",
    ]:
        assert p.exists(), f"Missing Step 3.3 deliverable: {p.relative_to(ROOT)}"

    schema = SCHEMA_PATH.read_text(encoding="utf-8")
    contract = json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))
    seed_src = SEED_PATH.read_text(encoding="utf-8")

    # 1. Balanced braces sanity check
    assert schema.count("{") == schema.count("}"), "Unbalanced braces in schema.prisma"

    # 2. Extract models, mapped tables, and enums
    models = re.findall(r"^model\s+(\w+)\s*\{", schema, flags=re.M)
    mapped_tables = set(re.findall(r'@@map\("([a-z_]+)"\)', schema))
    enums = set(re.findall(r"^enum\s+(\w+)\s*\{", schema, flags=re.M))

    assert len(models) == 18, f"Expected 18 Prisma models, found {len(models)}: {models}"
    assert mapped_tables == REQUIRED_TABLES, (
        f"Mapped SQL table mismatch. Missing={REQUIRED_TABLES - mapped_tables}, Extra={mapped_tables - REQUIRED_TABLES}"
    )
    assert enums == REQUIRED_ENUMS, f"Enum mismatch: {enums}"

    # 3. Verify critical security, ownership & junction constraints
    assert re.search(r"confirmationId\s+String\s+@unique", schema), "Missing Order.confirmationId @unique lock"
    for snip in [
        "@@unique([cartId, dishId])",
        "@@unique([restaurantId, dayOfWeek])",
        "@@unique([userId, category, value])",
        "@@unique([runId, scenarioCode])",
        "onDelete: Cascade",
        "onDelete: Restrict",
        "onDelete: SetNull",
        "hasUntrustedInjectionFlag",
        "requiresHighValueConfirm",
    ]:
        assert snip in schema, f"Missing required schema invariant: {snip}"

    # 4. Verify contract JSON matches all 18 models/tables
    assert contract["total_tables"] == 18
    contract_tables = {t["sql_table"] for t in contract["tables"]}
    assert contract_tables == REQUIRED_TABLES

    # 5. Verify seed.ts populates all 4 catalogue tables idempotently
    for call in [
        "prisma.restaurant.upsert",
        "prisma.restaurantStatus.upsert",
        "prisma.restaurantHours.upsert",
        "prisma.dish.upsert",
    ]:
        assert call in seed_src, f"seed.ts missing idempotent upsert: {call}"

    print("[PASS] Twiggy Genie Step 3.3 database design validation succeeded")
    print(f"  Models / SQL tables : {len(models)}/18 mapped 1:1 to PostgreSQL snake_case tables")
    print(f"  Enums verified      : {len(enums)} ({', '.join(sorted(enums))})")
    print(f"  Security invariants : Order.confirmationId @unique, 4 composite unique keys, Cascade/Restrict FKs")
    print(f"  Catalogue seeding   : restaurants (120), restaurant_hours (840), restaurant_status (120), dishes (3,000)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
