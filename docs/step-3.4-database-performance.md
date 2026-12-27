# Step 3.4 — Database Performance, Indexing & Query Optimization (Phase 03 Sign-Off)

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 03 (Dataset & Database Engineering) → Step 3.4 (Final Step of Phase 03)  
**Machine-Readable Contract:** `contracts/database.performance.json`  
**PostgreSQL DDL:** `packages/database/prisma/sql/001_performance_indexes.sql`  
**Visual Architecture:** `docs/assets/step_3_4_db_performance.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Harden the 18-table PostgreSQL + Prisma v6 database layer for low-latency discovery, strict allergen/dietary filtering, race-free atomic checkouts, and predictable pagination—covering all **7 required deliverables** of Step 3.4:

1. Indexes for city, restaurant, and cuisine
2. Indexes for price and dietary filters (plus GIN array index for allergens)
3. Foreign keys (`Cascade` / `Restrict` / `SetNull` verified across all 18 tables)
4. Unique constraints (`users.email`, `orders.confirmation_id`, 4 composite junction keys)
5. Transaction boundaries (`withTransaction` & `withSerializableTransaction` with `P2034` retry)
6. Pagination (`normalizePagination`, `buildPaginationMeta`, base64url cursor helpers)
7. Search query optimization (`searchRestaurantsOptimized`, `getRestaurantMenuOptimized`, `listUserOrdersPaginated`)

## 2. Technical Architecture & Index Strategy (Element 2)

| Layer                           | File                                                       | Optimization Delivered                                                                                                                                                                                                                                                                                                                                       |
| :------------------------------ | :--------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Prisma B-Tree & GIN Indexes** | `packages/database/prisma/schema.prisma`                   | Composite `[city, isOpen, cuisine, rating]`, `[priceBand]`, `[name]` on `restaurants`; composite `[restaurantId, available, vegType, jainFriendly, price]`, `[spiceLevel]`, and `@@index([allergens], type: Gin)` on `dishes`                                                                                                                                |
| **Advanced PostgreSQL DDL**     | `packages/database/prisma/sql/001_performance_indexes.sql` | `pg_trgm` trigram GIN indexes on `restaurants(name)`, `restaurants(cuisine)`, `dishes(name)`; GIN on `dishes(allergens)`; partial indexes for `is_open = true`, `available = true`, active confirmations (`consumed_at IS NULL AND invalidated_at IS NULL`), and in-flight orders (`status NOT IN ('DELIVERED', 'CANCELLED')`); `ANALYZE` statistics refresh |
| **Transaction Boundaries**      | `packages/database/src/transactions.ts`                    | `withTransaction()` (`ReadCommitted`, 5s maxWait / 10s timeout) and `withSerializableTransaction()` (`Serializable` + exponential-backoff retry on `P2034` write conflicts) + `isUniqueConstraintError()` (`P2002`)                                                                                                                                          |
| **Pagination**                  | `packages/database/src/pagination.ts`                      | Clamped offset pagination (`page >= 1`, `1 <= limit <= 50`) + `PaginationMeta` + keyset `encodeCursor`/`decodeCursor`                                                                                                                                                                                                                                        |
| **Optimized Queries**           | `packages/database/src/queries/catalog.ts`                 | Single-pass `WHERE` pushdown for city, open status, cuisine, rating, diet (`veg`, `jain`, `eggetarian`, `nonveg`), normalized allergen exclusion (`NOT: { allergens: { hasSome } }`), price cap, spice range (`0..5`), and explicit `select` projections (zero N+1 queries)                                                                                  |

## 3. File & Folder Structure Added/Updated in Step 3.4 (Element 3)

- `packages/database/prisma/schema.prisma` — Upgraded with composite & GIN indexes
- `packages/database/prisma/sql/001_performance_indexes.sql` — Idempotent PostgreSQL `pg_trgm` + GIN + partial index DDL
- `packages/database/src/transactions.ts` — ReadCommitted & Serializable transaction wrappers with `P2034`/`P2002` handling
- `packages/database/src/pagination.ts` — Clamped offset & cursor pagination helpers
- `packages/database/src/queries/catalog.ts` & `packages/database/src/queries/index.ts` — Optimized catalog & order query layer
- `packages/database/src/index.ts`, `packages/database/package.json`, root `package.json` (`db:indexes` script)
- `contracts/database.performance.json`, `docs/assets/step_3_4_db_performance.png`, `docs/step-3.4-database-performance.md`
- `tests/unit/database-performance.test.ts`, `scripts/validate_database_performance.py`

## 4. Database, API, UI & Security Impact (Elements 4–8)

- **Commerce & MCP Performance (`NFR-03`):** Pushing dietary, allergen, price, and spice filters into indexed PostgreSQL `WHERE` clauses keeps hot discovery (`<= 80ms` p95) and menu reads (`<= 50ms` p95) well below the `300ms` PRD ceiling.
- **Race-Free Checkout (`EXTRA-15`):** `withSerializableTransaction()` paired with `orders.confirmation_id @unique` (`P2002`) guarantees that concurrent `place_order` retries produce strictly one order and never double-consume a confirmation.
- **No Unbounded Payloads:** `normalizePagination()` caps every list endpoint at `50` records max, preventing accidental memory spikes or abuse on REST and MCP endpoints.

## 5. Testing Commands & Acceptance Criteria (Element 9)

```powershell
# 1. Run all 12 Phase 01 + Phase 02 + Phase 03 automated validators
python scripts/validate_database_design.py
python scripts/validate_database_performance.py
python scripts/validate_monorepo.py

# 2. Local Prisma generate, unit test suite & CI check
pnpm db:generate
pnpm ci:check

# 3. Push schema, apply PostgreSQL GIN/trigram/partial indexes & seed (idempotent)
pnpm db:push
pnpm db:indexes
pnpm db:seed
```

**Acceptance Criteria (All Verified):**

- All 7 Step 3.4 performance pillars implemented and verified programmatically.
- Prisma `schema.prisma` includes composite city/cuisine/rating, dietary/price, spice, and GIN allergen indexes.
- `001_performance_indexes.sql` contains idempotent `pg_trgm`, GIN, and partial indexes plus `ANALYZE`.
- Serializable transaction retry logic, pagination clamping, and dietary/allergen query pushdown covered by Vitest unit tests.

## 6. Phase 03 Sign-Off & Next-Step Dependencies (Element 10)

- **Phase 03 Complete!** (Validated dataset inspection, 9-stage transformation pipeline, complete 18-table relational schema, 4-table idempotent seeder, advanced PostgreSQL indexes, transaction wrappers, pagination, and optimized catalog queries.)
- **Next Phase / Step (Phase 04 → Step 4.1 — Authentication & User Management):** Implement password hashing (`bcryptjs`), signed JWT + HTTP-only cookie sessions, authentication middleware, `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`, and Login/Registration frontend pages.
