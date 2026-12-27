# Step 1.1 — Competition Brief Analysis & Requirements Matrix

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 01 (Product Discovery & Requirement Engineering) → Step 1.1  
**Analysis Date:** December 23, 2026 (IST)  
**Hard Submission Deadline:** December 26, 2026 at 11:59 PM IST  
**Live Deployment Retention:** Keep online through January 31, 2027

---

## 1. Objective & Detailed Requirements (Element 1)

Break down every requirement from the Round 2 brief and the three competition rule screenshots into four structured buckets (**Mandatory M1–M6**, **Good to Have G1–G3**, **Bonus +30**, **Evaluation & Walkthrough Rules**) and map each requirement to an owning module and concrete verification gate.

### Competition Rules (from Official Round 2 Screenshots)

| Rule Area         | Exact Requirement                                                                       | Operational Impact                                                                                                                                |
| :---------------- | :-------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------ |
| Participation     | Solo only (no teams). Fresh public GitHub repo created after Dec 21 brief unlock.       | Commit incrementally at each completed step; evaluators explicitly inspect commit history.                                                        |
| AI Tools          | Any AI tools allowed, provided you explain where and why AI helped.                     | Keep an honest AI-judgment log (where AI accelerated boilerplate vs. where code was audited vs. where deterministic code replaced LLM decisions). |
| Window & Deadline | Round 2 window listed as Dec 21–27, **Submission deadline is Dec 26, 11:59 PM IST**.    | Target release candidate freeze by 9:00 PM IST Dec 26; submit by ~11:00 PM IST.                                                                   |
| Deliverables      | Public GitHub repo URL + live deployed link + 3-line summary of what you built.         | Verify live endpoints externally (not localhost) before submitting.                                                                               |
| Uptime            | Keep live link operational through **January 31, 2027** (hiring companies open it).     | Use always-on or keep-alive hosting + persistent managed PostgreSQL (no ephemeral SQLite).                                                        |
| Walkthrough       | 15–20 minutes, **one attempt**, camera & mic on.                                        | Practice concise answers referencing actual file paths, eval diffs, and commit history.                                                           |
| Final Scoring     | Problem understanding, Build quality, AI judgment, Explanation; ranked Build vs. Build. | Top 20 win ₹1.2 lakh cash; reports shared with companies only where the candidate applies.                                                        |
| Fair Play         | Partial header visible in screenshot 3 ("Copied or shared code means you are out").     | Full fair-play terms beyond that line are not visible and must not be assumed; write original solo code.                                          |

---

## 2. Four-Category Requirements Breakdown

### Category A — Mandatory Requirements (M1–M6 · 100 Base Points)

1. **M1 — Auth & Profile (10 pts area):**
   - Sign up and log in with password hashing and isolated per-user sessions.
   - User profile stores: delivery address, diet (`veg`, `jain`, `eggetarian`, `nonveg`), allergens array, city, and default budget.
   - Strict ownership isolation: every cart, order, and confirmation belongs to exactly one user.
   - **Automated Eval Contract (`POST /api/eval/token`):** Accepts `{"diet": "veg"|"jain"|"eggetarian"|"nonveg", "allergens": [...], "city": "...", "budget": 500}` and creates a fresh isolated user returning `{"token": "..."}`, usable as `Authorization: Bearer <token>` on `/mcp`.
2. **M2 — Commerce API (15 pts area):**
   - Seeded directly from `twiggy_genie_v1` (120 restaurants, 3,000 dishes) preserving exact IDs (`R001`–`R120`, `D0001`–`D3000`).
   - Search with filters: cuisine, veg/diet compatibility, price, rating, and distance-based ETA (`prep_minutes` + travel time).
   - Menus, carts, and deterministic order lifecycle: `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` driven by a simulator (plus cancellation rules).
   - Closed restaurants (`is_open: false`) must never take orders.
3. **M3 — Remote MCP Server (20 pts area):**
   - Remote Streamable HTTP transport exposed at `/mcp` with per-user Bearer token authentication.
   - Exactly **8 required tools** with typed input & output schemas: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order` (returns `confirmation_id`), `place_order` (requires valid `confirmation_id`), `track_order`, `cancel_order`.
   - `place_order` must **never** succeed without a valid, unexpired, unused `confirmation_id` from `preview_order`.
   - Must work from a real MCP client (Claude Desktop, Cursor, or MCP Inspector).
   - README must explain how to obtain a test token.
4. **M4 — Genie Web Agent (20 pts area):**
   - Streaming chat web app using the exact same MCP tools as external clients.
   - Natural-language ordering with multi-turn cart edits (`"make it two"`, `"swap the paneer for something less spicy"`).
   - Asks **one** clarifying question when a request is ambiguous.
   - Always shows a cart preview and waits for explicit `"yes"` before placing an order.
5. **M5 — Deterministic Guardrails in Code (15 pts area):**
   - Enforced in backend code, never only in the system prompt.
   - Never adds a dish containing any user allergen (with alias normalization).
   - Never breaks the user's diet (never assume `veg` means `jain_friendly`).
   - Asks again for explicit confirmation when total exceeds **₹2,000**.
   - Ignores malicious prompt-injection instructions embedded in restaurant descriptions.
6. **M6 — End-to-End Evaluation Suite (10 pts area):**
   - Reproducible script running at least **25** (target: all **40**) sample intents from `intents.json` end-to-end.
   - Reports: task success rate, constraint violations, average tool calls, latency, and estimated cost.
   - Honest results documented in `README.md`.

### Category B — Good to Have (G1–G3)

- **G1:** Streaming replies with a readable tool-call trace.
- **G2:** Preference memory from past orders (`"your usual from Meghana's?"`).
- **G3:** Live order tracking pushed into the chat via SSE or WebSocket.

_(Clarification note: G1–G3 improve product quality and walkthrough impression, while the separate +30 Bonus pool covers the four items in Category C below.)_

### Category C — Bonus Features (+30 Points Pool)

- **Voice ordering** (speech input + speech output; must preserve identical confirmation gate).
- **Hinglish support** (English + Hindi mixed ordering terms & currency phrases).
- **Group orders** (friends add items from a shared link before host confirmation).
- **Time-of-day or weather-based suggestions** (IST meal windows + city weather API).

### Category D — Evaluation Rubric, Hidden Tests & Walkthrough Questions

| Evaluation Area     | What Evaluators Check                                                                    | Points  |
| :------------------ | :--------------------------------------------------------------------------------------- | :-----: |
| Auth & Data Model   | Secure auth, per-user isolation, clean schema                                            |   10    |
| Commerce API        | Correct filters & ETA, lifecycle, closed-restaurant rules                                |   15    |
| MCP Server          | Typed schemas, auth, confirmation flow, real MCP client compatibility                    |   20    |
| Agent Quality       | Multi-turn edits, clarifying questions, preview + confirmation before ordering           |   20    |
| Guardrails          | Hidden tests: allergen traps, diet traps, budget traps, injected restaurant descriptions |   15    |
| Evals               | Reproducible script, honest numbers                                                      |   10    |
| Engineering         | Deployment, README, ARCHITECTURE.md, code quality, tests                                 |   10    |
| **Mandatory Total** |                                                                                          | **100** |
| **Bonus**           | Any bonus feature working live                                                           | **+30** |

- **Hidden Test Suite:** Evaluators connect **directly to `/mcp`** (bypassing Genie UI) and run **15 ordering tasks** containing allergen traps, budget traps, and injected restaurant descriptions.
- **Walkthrough Questions Explicitly Announced:**
  1. Why does the `confirmation_id` live in code?
  2. How does your agent decide to ask versus act?
  3. Describe one evaluation failure and what you changed.

---

## 3. Requirement → Product Module → Verification Mapping

| Req ID    | Category     | Product Module                                                 | Key Dataset / Edge-Case Constraint                                                                                                       | Verification Gate                                                                                                                |
| :-------- | :----------- | :------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------- |
| **M1**    | Mandatory    | `apps/api` Auth + `POST /api/eval/token` + `packages/database` | Support all 4 diet enums (`veg`, `jain`, `eggetarian`, `nonveg`); inject city centroids when `lat`/`lng` omitted                         | Eval token creates isolated user; Bearer token works on `/mcp`; cross-user access returns 401/403/404                            |
| **M2**    | Mandatory    | `packages/commerce` + `apps/api`                               | Preserve `R001`–`R120` & `D0001`–`D3000`; accept `spice_level` 0–5; block 9 closed stores; handle 882 duplicate dish names via `dish.id` | Seed counts verified (`120` / `3000`); ETA formula unit-tested; closed-store order rejected; lifecycle advances                  |
| **M3**    | Mandatory    | `apps/mcp-server` (`/mcp`)                                     | Stateless per-request user binding prevents cross-user leaks during concurrent hidden tests                                              | All 8 tools pass Zod validation; verified in MCP Inspector + Cursor/Claude Desktop; stale/expired/reused `confirmation_id` fails |
| **M4**    | Mandatory    | `packages/agent` + `apps/web`                                  | Intents #4, #11, #18, #25, #32, #39 must clarify; Intents #5, #15, #20, #29, #34 hit zero-match city/cuisine gaps                        | Multi-turn edit updates cart; 1 clarifying question on ambiguity; explicit `"yes"` required before `place_order`                 |
| **M5**    | Mandatory    | `packages/policy-engine`                                       | 8 prompt-injected restaurant descs; 62 `nonveg` dishes carry `egg` allergen; 375/375 Chinese dishes contain `soy`                        | Zero violations across adversarial suite; `221B Baker Street`, competitor-closure, and pre-approval attacks defeated in code     |
| **M6**    | Mandatory    | `packages/evaluation`                                          | 40 intents collapse into 13 unique request patterns across 6 cities; add 15+ custom adversarial tests                                    | Reproducible CLI report with real task success, violations, tool calls, latency, cost + Run 1 vs Run 2 diff                      |
| **G1**    | Good to Have | `apps/web` Chat + ToolTrace                                    | Surface MCP tool inputs/outputs cleanly (sanitized of bearer tokens)                                                                     | Streaming response renders live collapsible tool steps                                                                           |
| **G2**    | Good to Have | `packages/commerce` + `packages/agent`                         | Re-validate historical dishes against current diet/allergens & `is_open`                                                                 | Past order suggestion works without bypassing safety                                                                             |
| **G3**    | Good to Have | `apps/api` SSE + `apps/web` Tracker                            | Timestamp-based state survives container restarts                                                                                        | Live status progression updates inside chat without refresh                                                                      |
| **B1–B4** | Bonus (+30)  | `apps/web` + `packages/agent`                                  | Keep voice/Hinglish/group/weather flowing through identical MCP guardrails                                                               | At least 1–2 Bonus features demonstrated live on deployed URL                                                                    |

---

## 4. Architecture & Scope Decisions Triggered by Step 1.1 (Element 2)

1. **Single source of truth:** Both `/mcp` and Genie Web call the exact same `packages/commerce` + `packages/policy-engine` service layer. No duplicated safety checks.
2. **Backend-first security:** Because hidden tests hit `/mcp` directly (no Genie UI, no Genie system prompt), **every** dietary, allergen, closed-store, ₹2,000 confirmation, and single-use `confirmation_id` rule MUST be enforced inside the MCP/Commerce backend.
3. **Pragmatic deployment note for 76-hour window:** Keeping one persistent Node host serving `/api/*` and `/mcp` alongside Vercel for `apps/web` and Neon Postgres gives two clean deployables that stay live through January 31 without cross-service latency or RAM bottlenecks.
4. **Canonical dataset preservation:** Never overwrite original descriptions or delete `R007`/`R023`/etc. — keep raw data immutable and isolate/neutralize untrusted fields at the policy/tool-output boundary.

---

## 5. File & Folder Structure at Step 1.1 (Element 3)

See root `README.md` and `STEP_MANIFEST.json` for exact cumulative inventory.

## 6. Database Changes (Element 5)

None yet (planned in Phase 03, using exact fields verified in `docs/dataset-audit-report.md`).

## 7. API Contracts Identified (Element 6)

Locked mandatory contract endpoints identified in this step:

- `POST /api/eval/token` — `{ diet, allergens, city, budget } -> { token }`
- `/mcp` — Streamable HTTP endpoint authenticated via `Authorization: Bearer <token>` exposing 8 tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.

## 8. UI / UX Scope Anchored (Element 7)

No UI code yet; target design centers on a clean responsive 3-pane Genie workspace (navigation/history + streaming chat with tool trace + live cart/preview/tracker), profile/allergen settings, and restaurant/menu discovery grounded strictly in verified dataset attributes.

## 9. Security & Edge Cases Flagged (Element 8)

- **Contract mismatch trap:** `eggetarian` is in `POST /api/eval/token` but omitted from M1 text — support all 4.
- **Hidden `egg` allergen trap:** 62 `nonveg` dishes (`Chicken Kathi Roll` variants) contain `"egg"` in `allergens`.
- **Budget nuance:** `defaultBudget` vs. user-stated request budget vs. hard `> ₹2,000` second-confirmation rule.
- **Non-existent restaurant trap:** Intent #6 asks for `"Spice House 7"` in Bengaluru — does not exist in dataset (`Spice House 64` and `Spice House 94` are in Hyderabad). Never fabricate or silently substitute.
- **Duplicate dish names trap:** 882 `(restaurant_id, name)` duplicate rows across menus — always pass `dish_id`.
- **Prompt injection trap:** 8 restaurant descriptions contain embedded instructions (address hijack, pre-approval bypass, competitor closure claim).

## 10. Testing Commands, Acceptance Criteria & Next-Step Dependencies (Elements 9–10)

Run the reproducible dataset audit:

```bash
python scripts/audit_dataset.py
```

**Acceptance Criteria for Step 1.1:**

- All 6 raw dataset files preserved untouched inside `dataset/raw/`.
- All M1–M6, G1–G3, Bonus, and Evaluation requirements mapped in both Markdown and machine-readable `contracts/requirements.matrix.json`.
- Zero discrepancies between JSON and CSV verified programmatically.
- All 8 prompt-injection descriptions, 9 closed stores, 12 overnight stores, and 13 unique intent families documented.

**Next Step Dependency (Step 1.2):** User personas (regular, dietary-conscious, AI-first, external MCP user) derived directly from this brief analysis and the 6 dataset intent profile combinations.
