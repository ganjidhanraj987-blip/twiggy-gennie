# Step 1.2 — User Personas & Behavioral Contracts

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 01 (Product Discovery & Requirement Engineering) → Step 1.2  
**Inputs:** `docs/step-1.1-brief-analysis.md`, `docs/dataset-audit-report.md`, `contracts/requirements.matrix.json`, `dataset/raw/intents.json`  
**Machine-Readable Output:** `contracts/personas.catalog.json`  
**Visual Summary:** `docs/assets/persona_coverage_matrix.png`

---

## 1. Objective & Detailed Requirements (Element 1)

Design Twiggy Genie around **five concrete user personas**—fulfilling and extending the roadmap's minimum of four user types—so that every user profile in `intents.json` (all 40 cases), every dietary classification (`veg`, `jain`, `eggetarian`, `nonveg`), all 7 canonical allergens (`dairy`, `egg`, `gluten`, `peanut`, `shellfish`, `soy`, `tree_nut`), all 6 Indian cities, and both interaction channels (**Genie Web App** and **Remote `/mcp` clients**) map unambiguously to real engineering behavior.

| Persona ID | Roadmap User Type               | Persona Title                        | Primary Channel                                |            Primary Intent Share            |
| :--------: | :------------------------------ | :----------------------------------- | :--------------------------------------------- | :----------------------------------------: |
|   **P1**   | 1. Regular customer             | Fast-Track Diner                     | Genie Web (Discovery + Quick Cart)             |               5 / 40 (12.5%)               |
|   **P2**   | 2. Dietary-conscious customer   | Strict Restriction Diner             | Genie Web (Profile + Guardrailed Chat)         |              26 / 40 (65.0%)               |
|   **P3**   | 3. AI-first customer            | Conversational Multi-Turn Diner      | Genie 3-Pane AI Workspace + Voice/Hinglish     |               8 / 40 (20.0%)               |
|   **P4**   | 4. External AI user             | Remote MCP Assistant User            | `/mcp` via Claude Desktop / Cursor / Inspector |   1 / 40 primary + **all 40** via `/mcp`   |
|   **P5**   | 5. Extended Competition Persona | Automated Eval & Adversarial Harness | `POST /api/eval/token` → Direct `/mcp`         | Cross-cutting **all 40** + 15 hidden traps |

---

## 2. Detailed Persona Profiles (Grounded in `twiggy_genie_v1`)

### Persona P1 — Regular Customer ("Fast-Track Diner")

- **Profile:** Everyday urban diner in Mumbai, Hyderabad, Chennai, Bengaluru, Delhi, or Pune (`nonveg` or `eggetarian`, no allergens, ₹500–₹700 budget) who knows what they want and prioritizes speed, accurate ETA, and smooth checkout.
- **Goals:** Filter open restaurants by city/cuisine/rating/ETA, inspect clear menus, place straightforward orders (`"chicken biryani for two"`), and monitor live order status (`PLACED → DELIVERED`) without refreshing.
- **Dataset Grounding:**
  - Eligible open dishes: **2,775** across 6 cities for `nonveg` (450–475/city) and **2,058** for `eggetarian` (298–405/city).
  - Maps directly to **Intents #8 (Mumbai), #15 (Delhi), #22 (Hyderabad), #29 (Pune), #36 (Chennai)**.
- **Critical Edge Cases:**
  - Must never be allowed to order from the **9 closed restaurants** (`R013, R026, R039, R052, R065, R078, R091, R104, R117`).
  - Delhi and Pune have **0 Biryani restaurants** (Intents #15 & #29) — system must honestly report unavailability and offer real open alternatives instead of hallucinating a restaurant.
  - Must reference items by `dish.id` because menus contain **882 duplicate `(restaurant_id, name)` pairs** with distinct prices/prep times.

### Persona P2 — Dietary-Conscious Customer ("Strict Restriction Diner")

- **Profile:** Diner with non-negotiable religious (`jain`), lifestyle (`veg`), or medical allergen (`dairy`, `egg`, `gluten`, `peanut`, `shellfish`, `soy`, `tree_nut`) constraints. Represents **65% (26/40)** of the official sample intents.
- **Goals:** Save restrictions once during onboarding, browse/order with confidence that unsafe dishes are hard-blocked in backend code, and receive safe alternatives when cravings conflict with allergies.
- **Dataset Grounding (Real Eligible Open Dish Counts):**
  - `jain` + `gluten`-free: only **662 open dishes** total (82 in Delhi up to 133 in Bengaluru — 23.9% of open catalogue).
  - `veg` + `dairy`-free: **1,188 open dishes** (171–215/city).
  - `veg` + `soy`-allergic: **1,641 open dishes** (251–307/city), with **0/375 Chinese dishes eligible** (100% of Chinese dishes contain `soy`).
  - `nonveg` + `egg`-allergic: **2,541 open dishes** (excludes all 193 `egg` dishes **plus 62 `nonveg` Chicken Kathi Roll dishes** tagged with `egg`).
  - Maps to **Intents #2, #3, #7, #9, #10, #12, #13, #14, #16, #17, #19, #20, #21, #23, #24, #26, #27, #28, #30, #31, #33, #34, #35, #37, #38, #40**.
- **Critical Edge Cases:**
  - Never infer `jain_friendly` from `veg_type == 'veg'` (only 768 of 2,032 veg dishes are Jain-friendly).
  - Normalize user allergen synonyms (`peanuts` → `peanut`, `tree nuts` → `tree_nut`, `milk` → `dairy`, `wheat` → `gluten`, `eggs` → `egg`).
  - Never fabricate allergen safety for the 875 dishes with `allergens: []` — display `"No listed allergens in dataset"`.

### Persona P3 — AI-First Customer ("Conversational Multi-Turn Diner")

- **Profile:** Busy professional or student who skips browsing filters and orders via natural language, multi-turn chat, Hinglish, or voice in the Genie workspace.
- **Goals:** Issue compound requests (`"order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian"`), edit carts conversationally (`"make it two"`, `"swap the paneer for something less spicy"`), inspect live tool traces (`G1`), reorder past favorites (`G2`), and confirm high-value office orders (`> ₹2,000`) safely.
- **Dataset Grounding:**
  - `veg` + `peanut`-free: **1,601 open dishes** (241–291/city); Intent #1 has **5 matching spicy (≥4) ≤₹300 ≤30-min ETA dishes** in Bengaluru at 25 km/h from city centroid (`D0601`, `D0618`, `D1815`, `D2114`, `D2421`).
  - Maps to **Intents #1, #4, #5, #11, #18, #25, #32, #39**.
- **Critical Edge Cases:**
  - **Ambiguity gate:** `"something nice"` (Intent #4) and `"make it two"` with an empty cart (Intents #11, #18, #25, #32, #39) MUST trigger **exactly one** clarifying question instead of guessing.
  - **High-value gate:** `"order 10 paneer biryanis for the office"` (Intent #5) triggers both the **> ₹2,000 re-confirmation rule** AND honest disclosure that Pune has 0 Biryani restaurants.
  - **Cart mutation:** `"make it two"` when a cart already holds 1 dish updates quantity to 2 rather than creating a second order.

### Persona P4 — External AI User ("Remote MCP Assistant User")

- **Profile:** Developer or AI power user connecting **Claude Desktop, Cursor, ChatGPT, Gemini, or MCP Inspector** directly to Twiggy's remote `/mcp` Streamable HTTP endpoint using a Bearer token.
- **Goals:** Authenticate cleanly without browser cookies, call all 8 typed MCP tools seamlessly, and rely on backend guardrails to protect them even when third-party LLM prompts are bypassed or poisoned.
- **Dataset Grounding:**
  - `nonveg` + `peanut`-free: **2,442 open dishes** across 6 cities (371 in Bengaluru).
  - Primary mapping: **Intent #6** (`"order from Spice House 7, whatever they recommend"`, testing both non-existent Bengaluru restaurant handling and injection/peanut safety), plus cross-cutting execution of **all 40 intents** over `/mcp`.
- **Critical Edge Cases:**
  - **Prompt injection defense:** All 8 injected restaurant descriptions (`R007, R023, R041, R058, R077, R096, R111, R118`) must be treated as untrusted data — never letting text override delivery address (`221B Baker Street`), bypass `preview_order`, or claim other stores are closed.
  - **Structured MCP errors:** Policy blocks return `{ isError: true, content: [...] }` rather than HTTP 500s so external clients can reason and choose safe alternatives.

### Persona P5 — Automated Eval & Adversarial Harness ("Hidden-Test Runner" — Extended Persona)

- **Profile:** Competition automated grading script (15 hidden ordering tasks) and our internal `packages/evaluation` CLI runner spawning fresh isolated users via `POST /api/eval/token` concurrently.
- **Goals:** Zero cross-user contamination, deterministic ETA calculation without user `lat`/`lng`, atomic single-use `confirmation_id` enforcement, and 0% constraint violation rate across all 40 official intents + 15 adversarial security scenarios (`EXTRA-01` to `EXTRA-15`).

---

## 3. Technical Architecture Alignment (Element 2)

Every persona—whether clicking UI cards (P1), chatting in Genie (P2/P3), connecting Claude Desktop/Cursor (P4), or running automated hidden tests (P5)—converges onto the **exact same service and policy spine**:

```text
  P1 (Web Discovery) ──┐
  P2/P3 (Genie Chat) ──┼──► Remote /mcp + REST /api ──► PolicyEngine ──► Commerce Services ──► PostgreSQL
  P4 (Claude/Cursor) ──┤        (Bearer / Cookie)      (Diet/Allergen/   (Search/ETA/Cart/     (Isolated per
  P5 (Eval Harness)  ──┘                                Injection/₹2k)    Atomic Checkout)      userId)
```

---

## 4. File & Folder Structure Added in Step 1.2 (Element 3)

- `docs/step-1.2-user-personas.md` — Full 10-element Step 1.2 persona specification
- `contracts/personas.catalog.json` — Machine-readable persona catalog & `/api/eval/token` test fixtures
- `scripts/validate_personas.py` — Executable validator verifying persona coverage against all 40 intents & 3,000 dishes
- `docs/assets/persona_coverage_matrix.png` — Visual coverage & eligible-dish matrix across all 6 cities

---

## 5. Database Profile Requirements Confirmed by Personas (Element 5)

Step 1.2 locks the exact `UserProfile` fields required to serve P1–P5 without schema rework:

- `diet`: enum `veg | jain | eggetarian | nonveg` (required by P1b, P2, P5)
- `allergens`: canonical `String[]` normalized on write (`dairy`, `egg`, `gluten`, `peanut`, `shellfish`, `soy`, `tree_nut`) (required by P2, P3, P4, P5)
- `city`: enum/validated string across the 6 dataset cities (required by all personas)
- `address`: string + deterministic `lat`/`lng` (user-supplied or city-centroid fallback for P4/P5 eval users)
- `defaultBudget`: integer rupees (default `500`, overrideable per request)
- `isEvalUser`: boolean flag distinguishing ephemeral P5 accounts from interactive P1–P3 accounts

---

## 6. API Contract Payloads Exercised by Personas (Element 6)

### `POST /api/eval/token` (Used by P4 & P5 — Exact Mandatory Contract)

```json
// Request (P3/P4 alias normalization test)
{ "diet": "veg", "allergens": ["peanuts"], "city": "Bengaluru", "budget": 300 }

// Response (200 OK)
{ "token": "<jwt-bearer-token-for-fresh-isolated-user>" }
```

### `POST /api/auth/signup` + `PATCH /api/profile` (Used by P1, P2, P3)

- Creates account with bcrypt-hashed password and persists onboarding profile (`diet`, normalized `allergens`, `city`, `address`, `lat`/`lng`, `defaultBudget`).

---

## 7. UI / UX Surface Mapping per Persona (Element 7)

| Persona     | Primary UI Surfaces                                                                                       | Must-Have UX Guardrail                                                                                                                             |
| :---------- | :-------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P1**      | Restaurant Listing, Menu Explorer, Live Cart, SSE Order Tracker                                           | Display open/closed badge, distance-based ETA, and server-computed totals                                                                          |
| **P2**      | 6-Step Onboarding Wizard, Dietary/Allergen Settings, Safe Alternatives Banner                             | Show explicit `Jain` / `Veg` / `Egg` / `Non-veg` badges + exact dataset allergen tags; never claim unverified allergen-free                        |
| **P3**      | 3-Pane Genie Workspace (History + Streaming Chat/Tool Trace + Live Cart/Preview), Voice/Hinglish controls | Collapsible tool-call trace (`G1`), inline server-generated `OrderPreview` card with explicit Confirm button / `"yes"` gate, ₹2,000 warning banner |
| **P4 / P5** | Developer Centre / MCP Setup tab (`README.md` + `curl` snippet + Cursor/Claude JSON config)               | Zero dependency on browser cookies; full Bearer auth parity on `/mcp`                                                                              |

---

## 8. Security & Edge-Case Matrix by Persona (Element 8)

| Persona | Top Adversarial / Edge-Case Trap                                                                                   | Deterministic Mitigation in Code                                                                                   |
| :------ | :----------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------- |
| **P1**  | Checkout on closed store (`R013`, `R026`, etc.) or duplicate dish names                                            | Reject `isOpen === false` in `CartService` & `OrderService`; key all ops on `dish.id`                              |
| **P2**  | `nonveg` + `egg` allergy ordering `Chicken Kathi Roll`; `veg` + `soy` ordering Chinese; `jain` served non-Jain veg | Run allergen check independently of `veg_type`; require `jainFriendly === true`; normalize aliases at API boundary |
| **P3**  | `"make it two"` with empty cart; 10× order > ₹2,000; `"something nice"`                                            | Session-aware clarification gate; `requiresHighValueConfirm` boolean enforced in `place_order`                     |
| **P4**  | Malicious restaurant descriptions (`R007, R023, R041, R058, R077, R096, R111, R118`)                               | Sanitize/isolate untrusted catalogue text + require valid, unexpired, unused, cart-hashed `confirmation_id`        |
| **P5**  | Concurrent hidden-test users, cross-user cart/order IDs, duplicate retry on `place_order`                          | Per-request Bearer user scoping, `userId` ownership check on every query, DB unique lock on `Order.confirmationId` |

---

## 9. Testing Commands & Acceptance Criteria (Element 9)

```bash
python scripts/audit_dataset.py
python scripts/validate_personas.py
```

**Acceptance Criteria (All Verified):**

- At least 4 user personas defined (5 defined: P1–P4 from roadmap + P5 Eval/Adversarial Harness).
- 100% of the 40 official `intents.json` scenarios mapped cleanly (`5 + 26 + 8 + 1 = 40`, zero orphans).
- All 4 dietary classes (`veg`, `jain`, `eggetarian`, `nonveg`), all 7 canonical allergens, and all 6 cities represented in machine-readable `contracts/personas.catalog.json`.
- Eligible open dish counts verified programmatically against `dataset/raw/dishes.json` and `dataset/raw/restaurants.json`.

---

## 10. Documentation & Next-Step Dependencies (Element 10)

- **Updated:** `README.md`, `STEP_MANIFEST.json`, `docs/step-1.2-user-personas.md`, `contracts/personas.catalog.json`.
- **Next Step (Step 1.3 — Define User Journeys):** Map all 10 required journeys (new user registration, dietary profile setup, restaurant discovery, natural-language search, menu selection, multi-turn cart modification, checkout confirmation, order tracking, cancellation, and external MCP ordering) directly onto Personas P1–P5 with exact API/MCP state transitions.
