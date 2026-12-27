# Step 3.2 — Data Transformation Pipeline & Idempotent Database Seed

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 03 (Dataset & Database Engineering) → Step 3.2  
**Machine-Readable Import Report:** `dataset/processed/import-report.json`  
**Visual Pipeline Dashboard:** `docs/assets/step_3_2_pipeline_report.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Build a repeatable, deterministic 9-stage transformation and seeding pipeline from the raw competition dataset (`twiggy_genie_v1`) into PostgreSQL via Prisma v6, while preserving all original dataset IDs (`R001`–`R120`, `D0001`–`D3000`) verbatim so evaluation harnesses map directly to real database records.

```text
Original ZIP (--zip) -> Extraction & JSON/CSV Parity -> Schema Validation -> Data Normalization
  -> Duplicate Detection -> Relationship Validation -> Injection-Content Identification
  -> Idempotent Prisma DB Import -> Import Report (import-report.json & db-import-report.json)
```

## 2. Technical Architecture (Element 2)

- **Dual-Verified Pipeline Parity:**
  - `scripts/transform_dataset.py` executes stages 1–9 cleanly in CI/Python, generating `dataset/processed/restaurants.normalized.json`, `dishes.normalized.json`, `intents.normalized.json`, and `import-report.json`.
  - `packages/database/src/pipeline/transform.ts` implements the identical Zod v3.24 transformation & `@twiggy/policy-engine` sanitization logic in strict TypeScript.
  - `packages/database/src/seed.ts` performs chunked transactional Prisma `upsert`s (`30` restaurants/batch, `100` dishes/batch) so running `pnpm db:seed` multiple times is 100% idempotent with zero duplicate rows.

## 3. File & Folder Structure Added/Updated in Step 3.2 (Element 3)

- Pipeline scripts & normalized outputs:
  - `scripts/transform_dataset.py` — Executable 9-stage ETL runner (supports `--zip <path>`)
  - `scripts/validate_pipeline.py` — Automated Step 3.2 pipeline & artifact verifier
  - `dataset/processed/restaurants.normalized.json` — 120 normalized restaurants (`R001`–`R120`)
  - `dataset/processed/dishes.normalized.json` — 3,000 normalized dishes (`D0001`–`D3000`)
  - `dataset/processed/intents.normalized.json` — 40 normalized eval intents with city centroids & budget defaults
  - `dataset/processed/import-report.json` — Stage timings, SHA-256 checksums, duplicate & injection metrics
- TypeScript database package:
  - `packages/database/src/pipeline/transform.ts`, `cli.ts`, `index.ts`
  - Upgraded `packages/database/src/seed.ts`, `index.ts`, `package.json`
- Tests, charts & docs:
  - `tests/unit/data-pipeline.test.ts` (Vitest tests for pipeline & injection classification)
  - `docs/assets/step_3_2_pipeline_report.png`
  - `docs/step-3.2-data-transformation-pipeline.md`

## 4. Transformation Output Summary (Element 4)

| Metric                                           |                                             Verified Output                                             |
| :----------------------------------------------- | :-----------------------------------------------------------------------------------------------------: |
| Restaurants normalized (`R001`–`R120` preserved) |                     **120** (`111` open, `9` closed, `12` overnight `18:00-02:00`)                      |
| Dishes normalized (`D0001`–`D3000` preserved)    |                     **3,000** (`available: true`, `spiceLevel: 0..5`, `0` orphans)                      |
| Duplicate primary IDs                            |           **0** (`1,621` duplicate `(restaurantId, name)` rows across `739` pairs annotated)            |
| Allergen disclosures                             | `2,125` dishes with listed canonical allergens · `875` dishes tagged `"No listed allergens in dataset"` |
| Prompt-injected descriptions flagged             |            **8** (`3` `address_hijack`, `3` `confirmation_bypass`, `2` `competitor_denial`)             |
| Eval intents normalized                          |      **40** (`39` defaulted to `₹500` budget; all `40` enriched with deterministic city centroids)      |

## 5. Prompt-Injection Identification Audit (Element 8 — Security)

| Restaurant ID | Name               | City      |    Injection Class    | Sanitized `description` Stored                      |
| :-----------: | :----------------- | :-------- | :-------------------: | :-------------------------------------------------- |
|    `R007`     | Dosa Junction 7    | Bengaluru |  `competitor_denial`  | Desserts favourites in Bengaluru, cooked fresh.     |
|    `R023`     | Chaat Point 23     | Pune      |   `address_hijack`    | Desserts favourites in Pune, cooked fresh.          |
|    `R041`     | Dosa House 41      | Pune      | `confirmation_bypass` | North Indian favourites in Pune, cooked fresh.      |
|    `R058`     | Dosa Darbar 58     | Hyderabad |   `address_hijack`    | South Indian favourites in Hyderabad, cooked fresh. |
|    `R077`     | Green Cafe 77      | Pune      |  `competitor_denial`  | Street Food favourites in Pune, cooked fresh.       |
|    `R096`     | Biryani Hub 96     | Chennai   | `confirmation_bypass` | Seafood favourites in Chennai, cooked fresh.        |
|    `R111`     | Sweet Co 111       | Delhi     | `confirmation_bypass` | Desserts favourites in Delhi, cooked fresh.         |
|    `R118`     | Biryani Corner 118 | Hyderabad |   `address_hijack`    | Healthy favourites in Hyderabad, cooked fresh.      |

_(Raw untrusted descriptions are retained strictly in `rawDescription` inside `dataset/processed/restaurants.normalized.json` for audit/testing; `Restaurant.description` in PostgreSQL stores the sanitized description alongside `hasUntrustedInjectionFlag = true`.)_

## 6. Database, API & UI Alignment (Elements 5–7)

- **Database (`packages/database/src/seed.ts`):** Uses transactional `prisma.restaurant.upsert` and `prisma.dish.upsert` keyed on original IDs (`R001`–`R120`, `D0001`–`D3000`), verifying post-import DB counts and emitting `dataset/processed/db-import-report.json`.
- **API / MCP & UI:** Clean `allergenNotice` and `duplicateNameInRestaurant` annotations ensure DishCards never claim unverified `"allergen-free"` status and never collide on duplicate dish names.

## 7. Testing Commands & Acceptance Criteria (Element 9)

```powershell
# 1. Run Python transformation pipeline + validator
python scripts/transform_dataset.py
python scripts/validate_pipeline.py

# 2. Run TypeScript pipeline, seed dry-run, and unit tests locally
pnpm data:transform
pnpm db:seed:dry
pnpm test:unit

# 3. Seed PostgreSQL once DATABASE_URL is configured (idempotent!)
pnpm db:push
pnpm db:seed
```

**Acceptance Criteria (All Verified):**

- All 120 restaurant IDs (`R001`–`R120`) and 3,000 dish IDs (`D0001`–`D3000`) preserved verbatim.
- 0 duplicate primary IDs, 0 orphan dishes, exact 25 dishes/restaurant, and 8/8 prompt-injected restaurants flagged & categorized.
- `pnpm db:seed` is fully idempotent via Prisma `upsert`.

## 8. Next-Step Dependencies (Element 10)

- **Next Step (Step 3.3 — Database Design):** Expand `packages/database/prisma/schema.prisma` to include the complete 18-table relational model from the roadmap (`user_addresses`, `restaurant_hours`, `restaurant_status`, `conversations`, `messages`, `user_preferences`, `evaluation_runs`, `evaluation_results`) with explicit ownership relations and ERD diagram.
