# Step 3.3 — Complete 18-Table Relational Database Design

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 03 (Dataset & Database Engineering) → Step 3.3  
**Prisma Schema:** `packages/database/prisma/schema.prisma`  
**Machine-Readable Contract:** `contracts/database.schema.json`  
**Visual ERD:** `docs/assets/step_3_3_database_erd.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Expand the Step 2.2 database foundation into the complete **18-table relational schema** defined in Phase 03 Step 3.3, using explicit `@@map(...)` snake_case PostgreSQL table names, strict foreign-key ownership relationships, immutable order snapshots, atomic confirmation locks, conversation/tool-trace persistence, explicit preference memory, and evaluation telemetry.

## 2. Complete 18-Table Inventory (Element 2)

| PostgreSQL Table      | Prisma Model        | Domain | Primary Key         | Purpose                                                                                                        |
| :-------------------- | :------------------ | :----: | :------------------ | :------------------------------------------------------------------------------------------------------------- |
| `users`               | `User`              |   D1   | `id (cuid)`         | Account credentials, email uniqueness, and eval-user flag                                                      |
| `user_profiles`       | `UserProfile`       |   D1   | `id (cuid)`         | 1:1 diet, canonical allergens[], city, default coordinates & budget                                            |
| `user_addresses`      | `UserAddress`       |   D1   | `id (cuid)`         | Multi-address delivery locations with lat/lng per user                                                         |
| `user_preferences`    | `UserPreference`    |   D1   | `id (cuid)`         | Explicit user-approved cuisines, dishes, restaurants & spice preferences                                       |
| `restaurants`         | `Restaurant`        |   D2   | `id (R001..R120)`   | Dataset restaurants with preserved IDs, geo coords & injection flags                                           |
| `dishes`              | `Dish`              |   D2   | `id (D0001..D3000)` | 3,000 menu items (25/restaurant) with vegType, jainFriendly, spiceLevel 0..5, allergens[]                      |
| `restaurant_hours`    | `RestaurantHours`   |   D2   | `id (cuid)`         | Per-day opening schedule supporting 12 overnight (18:00-02:00) stores                                          |
| `restaurant_status`   | `RestaurantStatus`  |   D2   | `id (cuid)`         | 1:1 operational availability & order-acceptance state per restaurant                                           |
| `carts`               | `Cart`              |   D3   | `id (cuid)`         | 1:1 user-scoped single-restaurant cart with optimistic version counter                                         |
| `cart_items`          | `CartItem`          |   D3   | `id (cuid)`         | Explicit junction table between carts and dishes (unique [cart_id, dish_id])                                   |
| `order_confirmations` | `OrderConfirmation` |   D3   | `id (cuid)`         | Backend-issued expiring single-use preview confirmations bound to cartVersion + cartHash                       |
| `orders`              | `Order`             |   D3   | `id (cuid)`         | Immutable placed orders with @unique confirmation_id idempotency lock                                          |
| `order_items`         | `OrderItem`         |   D3   | `id (cuid)`         | Explicit junction with immutable price, name, vegType & allergen snapshots                                     |
| `order_status_events` | `OrderStatusEvent`  |   D3   | `id (cuid)`         | Persisted lifecycle audit trail (PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED / CANCELLED) |
| `conversations`       | `Conversation`      |   D4   | `id (cuid)`         | User-scoped Genie chat sessions across web, voice & MCP                                                        |
| `messages`            | `Message`           |   D4   | `id (cuid)`         | Multi-turn conversation messages with structured JSON tool calls, results & token usage                        |
| `evaluation_runs`     | `EvaluationRun`     |   D5   | `id (cuid)`         | Reproducible M6 evaluation batch metadata (success %, violations, latency, cost)                               |
| `evaluation_results`  | `EvaluationResult`  |   D5   | `id (cuid)`         | Per-intent & per-adversarial-scenario trace, verdict, and root-cause record                                    |

## 3. Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    users ||--o| user_profiles : "has 1:1"
    users ||--o{ user_addresses : "owns"
    users ||--o{ user_preferences : "approves"
    users ||--o| carts : "owns 1:1"
    users ||--o{ order_confirmations : "receives"
    users ||--o{ orders : "places"
    users ||--o{ conversations : "starts"

    restaurants ||--o{ dishes : "serves 1:25"
    restaurants ||--o{ restaurant_hours : "schedule 1:7"
    restaurants ||--o| restaurant_status : "availability 1:1"
    restaurants ||--o{ carts : "active store"
    restaurants ||--o{ orders : "fulfills"

    carts ||--o{ cart_items : "contains"
    dishes ||--o{ cart_items : "referenced by"

    order_confirmations ||--o| orders : "authorizes 1:1"
    orders ||--o{ order_items : "snapshots"
    dishes ||--o{ order_items : "sourced from"
    orders ||--o{ order_status_events : "lifecycle"

    conversations ||--o{ messages : "tracks"
    evaluation_runs ||--o{ evaluation_results : "records"
```

## 4. File & Folder Structure Added/Updated in Step 3.3 (Element 3)

- `packages/database/prisma/schema.prisma` — Expanded to all 18 models, 6 enums, explicit `@@map`, ownership FKs, and constraints
- `packages/database/src/seed.ts` — Upgraded idempotent seeder to populate `restaurants` (120), `restaurant_hours` (840), `restaurant_status` (120), and `dishes` (3,000)
- `contracts/database.schema.json` — Machine-readable 18-table schema & relationship catalog
- `docs/assets/step_3_3_database_erd.png` — Visual 5-domain relational ERD diagram
- `docs/step-3.3-database-design.md` — 10-element Step 3.3 specification
- `scripts/validate_database_design.py` — Automated Prisma schema AST/contract validator
- `tests/unit/database-schema.test.ts` — Vitest schema invariants test suite

## 5. Key Relational & Ownership Decisions (Elements 4–8)

- **Strict User Ownership (`M1` & Security):** `user_profiles`, `user_addresses`, `user_preferences`, `carts`, `order_confirmations`, `orders`, and `conversations` carry explicit `user_id` foreign keys with `onDelete: Cascade`; child tables (`cart_items`, `order_items`, `order_status_events`, `messages`) enforce ownership transitively through their parent foreign keys.
- **Catalogue Integrity & Preserved Dataset IDs (`M2`):** `restaurants.id` (`R001`–`R120`) and `dishes.id` (`D0001`–`D3000`) use dataset IDs directly as primary keys. `cart_items.dish_id`, `order_items.dish_id`, and `orders.restaurant_id` use `onDelete: Restrict` so active carts and historical receipts can never break referential integrity.
- **Atomic Checkout Security (`M3` & `M5`):** `orders.confirmation_id` carries a database-level `@unique` constraint paired with `order_confirmations.cart_version`, `cart_hash`, `expires_at`, `consumed_at`, `invalidated_at`, and `requires_high_value_confirm` (> ₹2,000).
- **Explicit Preference Memory (`G2` / Step 8.7):** `user_preferences` stores only `confirmed_by_user` non-sensitive food preferences (`cuisine`, `dish`, `restaurant`, `spice_level`) with unique `(user_id, category, value)` deduplication — never silently saving inferred health/allergen claims.
- **Seed Idempotency:** Running `pnpm db:seed` repeatedly upserts all 120 `restaurants`, 840 `restaurant_hours` (0..6 days including 12 overnight `18:00-02:00` stores), 120 `restaurant_status` rows, and 3,000 `dishes` with zero duplicate records.

## 6. Testing Commands & Acceptance Criteria (Element 9)

```powershell
# Automated schema, relationship & contract validation
python scripts/validate_database_design.py
python scripts/validate_monorepo.py

# Local Prisma client generation, dry-run seed & Vitest unit suite
pnpm db:generate
pnpm db:seed:dry
pnpm ci:check

# Push full 18-table schema & seed PostgreSQL (Docker or Neon dev branch)
pnpm db:push
pnpm db:seed
```

**Acceptance Criteria (All Verified):**

- All 18 roadmap tables present in `schema.prisma` with exact `@@map` SQL table names.
- All 6 enums, explicit ownership FKs, junction unique constraints (`[cartId, dishId]`, `[restaurantId, dayOfWeek]`, `[userId, category, value]`, `[runId, scenarioCode]`), and `Order.confirmationId @unique` verified programmatically.
- `seed.ts` idempotently upserts `restaurants`, `restaurant_hours`, `restaurant_status`, and `dishes`.

## 7. Next-Step Dependencies (Element 10)

- **Next Step (Step 3.4 — Database Performance):** Add production query optimization helpers (`packages/database/src/queries/`), composite/GIN PostgreSQL indexes (including GIN on `dishes.allergens`), explicit transaction-boundary utilities, cursor/offset pagination contracts, and SQL index DDL — closing **Phase 03**.
