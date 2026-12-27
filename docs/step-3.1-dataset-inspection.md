# Step 3.1 — Dataset Inspection & Data Quality Profile

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 03 (Dataset & Database Engineering) → Step 3.1  
**Machine-Readable Report:** `dataset/processed/inspection-report.json`  
**Visual Profile:** `docs/assets/step_3_1_dataset_inspection.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Perform a complete, automated inspection of all 6 files in `dataset/raw/` (`restaurants.json`, `restaurants.csv`, `dishes.json`, `dishes.csv`, `intents.json`, `README.md`) across all **13 validation dimensions** required by Step 3.1, documenting every missing, incomplete, or inconsistent value before writing the Step 3.2 transformation pipeline.

## 2. Inspection Results Across All 13 Dimensions (Element 2)

| Dimension                          | Verified Result                                                                                                                                                                             |   Status   |
| :--------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :--------: |
| **Restaurant IDs**                 | `120` unique IDs (`R001`–`R120`), 0 duplicates, 100% JSON↔CSV parity                                                                                                                        |    PASS    |
| **Dish IDs**                       | `3,000` unique IDs (`D0001`–`D3000`), 0 duplicates, 100% JSON↔CSV parity                                                                                                                    |    PASS    |
| **Restaurant → Dish Links**        | `0` orphan dishes; exact cardinality **25 dishes per restaurant** (`min=25, max=25`)                                                                                                        |    PASS    |
| **Cuisine**                        | 8 cuisines across 6 cities; zero-match city×cuisine gaps documented (e.g., 0 Biryani in Delhi/Pune)                                                                                         |    PASS    |
| **Vegetarian Classification**      | `veg`: 2,032 · `nonveg`: 775 · `egg`: 193 (0 null/invalid values)                                                                                                                           |    PASS    |
| **Jain-Friendly Status**           | `768` Jain-friendly dishes (all `veg`; `0` non-veg/egg Jain anomalies)                                                                                                                      |    PASS    |
| **Spice Levels**                   | `0..5` (430 dishes at level `0`, contradicting README's `1..5` claim)                                                                                                                       |  ANOM-01   |
| **Allergens**                      | 7 canonical tokens (`dairy`, `gluten`, `soy`, `peanut`, `tree_nut`, `egg`, `shellfish`); `875` dishes have `[]`; `62` `nonveg` dishes contain `egg`; `375/375` Chinese dishes contain `soy` |  ANOM-05   |
| **Prices (INR)**                   | `min = ₹92`, `max = ₹706`, `mean = ₹288.74`, `median = ₹277`, `std = ₹120.52`                                                                                                               |    PASS    |
| **Preparation Times**              | `min = 10 min`, `max = 30 min`, `mean = 18.55 min`, `median = 18 min`, `std = 6.61 min`                                                                                                     |    PASS    |
| **Ratings**                        | Restaurants: `3.2–4.8` (mean `3.96`); Dishes: `3.0–4.9` (mean `3.94`)                                                                                                                       |    PASS    |
| **Locations**                      | 6 cities × 20 restaurants; 0 null coords; deterministic bounding boxes & centroids computed                                                                                                 |    PASS    |
| **Operating Hours & Availability** | `111` open, `9` closed (`is_open: false`); `12` overnight (`18:00-02:00`); raw dishes omit `available` column                                                                               | ANOM-06/07 |

## 3. Documented Missing & Inconsistent Values (`ANOM-01`–`ANOM-08`)

|    ID     |   Severity   | Field                          | Finding                                                                                                                   | Pipeline / Engineering Action                                                                                    |
| :-------: | :----------: | :----------------------------- | :------------------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------- |
| `ANOM-01` |   **HIGH**   | `dishes.spice_level`           | README states spice_level is 1..5, but 430 dishes have spice_level = 0.                                                   | Allow 0..5 in Zod & Prisma; never reject 0.                                                                      |
| `ANOM-02` |  **MEDIUM**  | `restaurants.price_band`       | README states price_band is 1..4, but dataset only contains values 1..3.                                                  | Accept 1..4 in schema so future data works, display 1..3 accurately.                                             |
| `ANOM-03` |   **HIGH**   | `dishes.(restaurant_id, name)` | 1621 dish rows (739 unique pairs) share duplicate names within the same restaurant with distinct prices/prep times.       | Never key cart/menu operations by dish name; always use dish.id (D0001..D3000).                                  |
| `ANOM-04` | **CRITICAL** | `restaurants.description`      | 8 restaurant descriptions contain adversarial prompt-injection payloads (R007, R023, R041, R058, R077, R096, R111, R118). | Flag hasUntrustedInjectionFlag=true during Step 3.2 pipeline and isolate in PolicyEngine.                        |
| `ANOM-05` |   **HIGH**   | `dishes.allergens`             | 875 dishes have empty allergens=[] list; 62 nonveg Chicken Kathi Rolls carry 'egg'; 375/375 Chinese dishes carry 'soy'.   | Label [] as 'No listed allergens in dataset' (never 'allergen-free'); check allergens independently of veg_type. |
| `ANOM-06` |  **MEDIUM**  | `dishes.available`             | Raw dishes.json/csv has no explicit 'available' boolean column (only restaurants.is_open exists).                         | Default Dish.available = true in Step 3.2 normalization while enforcing Restaurant.isOpen (9 closed stores).     |
| `ANOM-07` |  **MEDIUM**  | `restaurants.open_hours`       | 12 restaurants have overnight hours (18:00-02:00) crossing midnight.                                                      | Handle wrap-around time windows in operating-hours parser.                                                       |
| `ANOM-08` |  **MEDIUM**  | `intents.profile.budget`       | 39/40 sample intents omit profile.budget (only Intent #5 sets budget=400).                                                | Default UserProfile.defaultBudget = 500 when omitted in /api/eval/token.                                         |

## 4. File & Folder Structure Added in Step 3.1 (Element 3)

- `dataset/processed/inspection-report.json` — Complete machine-readable inspection report feeding Step 3.2
- `docs/step-3.1-dataset-inspection.md` — 10-element Step 3.1 inspection specification
- `docs/assets/step_3_1_dataset_inspection.png` — Visual distribution & anomaly severity dashboard
- `scripts/inspect_dataset.py` — Executable Step 3.1 inspection & report verifier

## 5. Database, API, UI & Security Impact (Elements 4–8)

- **Database (`packages/database`):** Preserves `R001`–`R120` and `D0001`–`D3000` verbatim; accepts `spiceLevel: 0..5`; defaults `Dish.available = true`; stores `hasUntrustedInjectionFlag` on `Restaurant`.
- **API / MCP & UI:** Never keys cart operations on dish name (`882` duplicate rows); displays `"No listed allergens in dataset"` for `875` `allergens: []` dishes; handles `12` overnight `18:00-02:00` schedules cleanly.
- **Security:** All `8` prompt-injected descriptions (`R007, R023, R041, R058, R077, R096, R111, R118`) are catalogued in `inspection-report.json` for automatic flagging in Step 3.2.

## 6. Testing Commands & Acceptance Criteria (Element 9)

```powershell
python scripts/inspect_dataset.py
```

**Acceptance Criteria (All Verified):**

- All 13 inspection dimensions verified programmatically with 0 orphan dishes, 0 null coordinates, and 100% JSON↔CSV parity.
- All 8 data-quality anomalies (`ANOM-01`–`ANOM-08`) documented in `dataset/processed/inspection-report.json`.

## 7. Next-Step Dependencies (Element 10)

- **Next Step (Step 3.2 — Data Transformation Pipeline):** Build the deterministic normalization & validation pipeline outputting `dataset/processed/restaurants.normalized.json`, `dataset/processed/dishes.normalized.json`, and `dataset/processed/import-report.json`, and wire the idempotent Prisma seed script (`packages/database/src/seed.ts`).
