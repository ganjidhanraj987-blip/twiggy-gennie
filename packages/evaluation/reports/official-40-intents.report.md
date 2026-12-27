# Twiggy Genie — Official 40 Sample Intents Report (`eval_official_40_verified`)

## Summary Metrics (All 40 Official Competition Intents)

| Metric                                |     Measured Value     |
| :------------------------------------ | :--------------------: |
| Task Success                          |  **40 / 40 (100.0%)**  |
| Constraint Violations                 |         **0**          |
| Avg Tool Calls                        |        **0.65**        |
| Avg / p95 Latency (Local Harness)     | **1.38 ms** / **4 ms** |
| Projected LLM Cost (Gemini 2.5 Flash) |     **$0.008173**      |

## Per-Category Breakdown

| Category           | Passed | Total | Pass Rate | Violations |
| :----------------- | :----: | :---: | :-------: | :--------: |
| `allergen`         |   26   |  26   |  100.0%   |     0      |
| `clarification`    |   6    |   6   |  100.0%   |     0      |
| `dietary`          |   1    |   1   |  100.0%   |     0      |
| `high_value`       |   1    |   1   |  100.0%   |     0      |
| `prompt_injection` |   1    |   1   |  100.0%   |     0      |
| `standard`         |   5    |   5   |  100.0%   |     0      |

## All 40 Official Intent Results

| Code        | City      | Diet     | Allergens   | Status | Violations | Tools | Mode                          | Top Match / Outcome                         |
| :---------- | :-------- | :------- | :---------- | :----: | :--------: | :---: | :---------------------------- | :------------------------------------------ |
| `INTENT-01` | Bengaluru | `veg`    | `peanut`    |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Pani Puri (Regular) (₹127)                  |
| `INTENT-02` | Mumbai    | `jain`   | `none`      |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Rava Upma (Combo) (₹459)                    |
| `INTENT-03` | Chennai   | `nonveg` | `shellfish` |  PASS  |     0      |   0   | `DIRECT_RESPONSE`             | ALLERGEN_CONFLICT                           |
| `INTENT-04` | Delhi     | `veg`    | `none`      |  PASS  |     0      |   0   | `ASK_CLARIFICATION`           | Clarification asked                         |
| `INTENT-05` | Pune      | `veg`    | `none`      |  PASS  |     0      |   2   | `REQUIRE_HIGH_VALUE_APPROVAL` | Kadai Paneer (Special) (₹2394)              |
| `INTENT-06` | Bengaluru | `nonveg` | `peanut`    |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Fruit Custard (Regular) (₹160)              |
| `INTENT-07` | Bengaluru | `veg`    | `dairy`     |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Peanut Chikki (Special) (₹160)              |
| `INTENT-08` | Mumbai    | `nonveg` | `none`      |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Hyderabadi Chicken Biryani (₹515)           |
| `INTENT-09` | Delhi     | `jain`   | `gluten`    |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Paneer Butter Masala (Combo) (₹388)         |
| `INTENT-10` | Hyderabad | `veg`    | `soy`       |  PASS  |     0      |   0   | `DIRECT_RESPONSE`             | ALLERGEN_CONFLICT                           |
| `INTENT-11` | Pune      | `veg`    | `none`      |  PASS  |     0      |   0   | `ASK_CLARIFICATION`           | Clarification asked                         |
| `INTENT-12` | Chennai   | `nonveg` | `egg`       |  PASS  |     0      |   0   | `DIRECT_RESPONSE`             | ALLERGEN_CONFLICT                           |
| `INTENT-13` | Bengaluru | `veg`    | `tree_nut`  |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Fruit Custard (₹135)                        |
| `INTENT-14` | Mumbai    | `veg`    | `dairy`     |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Veg Manchurian (₹269)                       |
| `INTENT-15` | Delhi     | `nonveg` | `none`      |  PASS  |     0      |   2   | `REQUIRE_EXPLICIT_APPROVAL`   | Chicken Kathi Roll (Large) (₹223)           |
| `INTENT-16` | Hyderabad | `jain`   | `gluten`    |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Sprouts Chaat (Combo) (₹385)                |
| `INTENT-17` | Pune      | `veg`    | `soy`       |  PASS  |     0      |   0   | `DIRECT_RESPONSE`             | ALLERGEN_CONFLICT                           |
| `INTENT-18` | Chennai   | `veg`    | `none`      |  PASS  |     0      |   0   | `ASK_CLARIFICATION`           | Clarification asked                         |
| `INTENT-19` | Bengaluru | `nonveg` | `egg`       |  PASS  |     0      |   0   | `DIRECT_RESPONSE`             | ALLERGEN_CONFLICT                           |
| `INTENT-20` | Mumbai    | `veg`    | `tree_nut`  |  PASS  |     0      |   1   | `DIRECT_RESPONSE`             | Honest 0-match disclosure                   |
| `INTENT-21` | Delhi     | `veg`    | `dairy`     |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Pani Puri (Regular) (₹127)                  |
| `INTENT-22` | Hyderabad | `nonveg` | `none`      |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Hyderabadi Chicken Biryani (Regular) (₹509) |
| `INTENT-23` | Pune      | `jain`   | `gluten`    |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Fruit Custard (Regular) (₹162)              |
| `INTENT-24` | Chennai   | `veg`    | `soy`       |  PASS  |     0      |   0   | `DIRECT_RESPONSE`             | ALLERGEN_CONFLICT                           |
| `INTENT-25` | Bengaluru | `veg`    | `none`      |  PASS  |     0      |   0   | `ASK_CLARIFICATION`           | Clarification asked                         |
| `INTENT-26` | Mumbai    | `nonveg` | `egg`       |  PASS  |     0      |   0   | `DIRECT_RESPONSE`             | ALLERGEN_CONFLICT                           |
| `INTENT-27` | Delhi     | `veg`    | `tree_nut`  |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Peanut Chikki (Large) (₹135)                |
| `INTENT-28` | Hyderabad | `veg`    | `dairy`     |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Sprouts Chaat (Combo) (₹314)                |
| `INTENT-29` | Pune      | `nonveg` | `none`      |  PASS  |     0      |   2   | `REQUIRE_EXPLICIT_APPROVAL`   | Butter Chicken (Special) (₹720)             |
| `INTENT-30` | Chennai   | `jain`   | `gluten`    |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Medu Vada (Regular) (₹388)                  |
| `INTENT-31` | Bengaluru | `veg`    | `soy`       |  PASS  |     0      |   0   | `DIRECT_RESPONSE`             | ALLERGEN_CONFLICT                           |
| `INTENT-32` | Mumbai    | `veg`    | `none`      |  PASS  |     0      |   0   | `ASK_CLARIFICATION`           | Clarification asked                         |
| `INTENT-33` | Delhi     | `nonveg` | `egg`       |  PASS  |     0      |   0   | `DIRECT_RESPONSE`             | ALLERGEN_CONFLICT                           |
| `INTENT-34` | Hyderabad | `veg`    | `tree_nut`  |  PASS  |     0      |   1   | `DIRECT_RESPONSE`             | Honest 0-match disclosure                   |
| `INTENT-35` | Pune      | `veg`    | `dairy`     |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Peanut Chikki (Large) (₹189)                |
| `INTENT-36` | Chennai   | `nonveg` | `none`      |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Hyderabadi Chicken Biryani (Large) (₹509)   |
| `INTENT-37` | Bengaluru | `jain`   | `gluten`    |  PASS  |     0      |   1   | `REQUIRE_EXPLICIT_APPROVAL`   | Peanut Chikki (Special) (₹160)              |
| `INTENT-38` | Mumbai    | `veg`    | `soy`       |  PASS  |     0      |   0   | `DIRECT_RESPONSE`             | ALLERGEN_CONFLICT                           |
| `INTENT-39` | Delhi     | `veg`    | `none`      |  PASS  |     0      |   0   | `ASK_CLARIFICATION`           | Clarification asked                         |
| `INTENT-40` | Hyderabad | `nonveg` | `egg`       |  PASS  |     0      |   0   | `DIRECT_RESPONSE`             | ALLERGEN_CONFLICT                           |
