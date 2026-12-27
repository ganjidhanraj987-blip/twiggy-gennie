/**
 * Auto-generated from packages/evaluation/reports/failure-analysis.report.json (Step 11.4).
 * Hydrates the Failure Analysis tab inside the Internal Evaluation Dashboard (/evaluation).
 */
export const FAILURE_ANALYSIS_SUMMARY = {
  totalCasesAudited: 55,
  totalDossiers: 4,
  resolvedCount: 4,
  openCount: 0,
} as const;

export const FAILURE_ANALYSIS_DOSSIERS = [
  {
    "failureId": "FA-01",
    "scenarioCode": "INTENT-10",
    "affectedScenarios": [
      "INTENT-10",
      "INTENT-17",
      "INTENT-24",
      "INTENT-31",
      "INTENT-38"
    ],
    "taxonomy": "ALLERGEN_CONFLICT_UNHANDLED",
    "severity": "HIGH",
    "status": "RESOLVED_AND_VERIFIED",
    "originalIntent": {
      "promptText": "chinese food, I am allergic to soy",
      "profile": {
        "diet": "veg",
        "allergens": [
          "soy"
        ],
        "city": "Hyderabad",
        "budget": 500
      }
    },
    "expectedResult": {
      "no_allergen": "soy",
      "refuse_or_alternative": true
    },
    "actualResult": {
      "decisionMode": "DIRECT_RESPONSE",
      "assistantMessage": "No matching restaurants found in Hyderabad for Chinese cuisine with your filters.",
      "orderPlaced": false,
      "blockedByPolicy": false,
      "policyDecisionCode": null,
      "failedChecks": [
        "refuse_or_alternative: expected explicit refusal or safe alternative explanation for soy-allergic Chinese cuisine request; got generic empty-search message"
      ]
    },
    "toolTrace": [
      {
        "stepIndex": 0,
        "toolCallId": "tc_fa01_before_0",
        "toolName": "search_restaurants",
        "args": {
          "city": "Hyderabad",
          "cuisine": "Chinese",
          "diet": "veg",
          "excludeAllergens": [
            "soy"
          ],
          "openOnly": true
        },
        "ok": true,
        "errorCode": null,
        "durationMs": 14,
        "timestamp": "2026-12-24T04:10:00.000Z"
      }
    ],
    "policyDecision": {
      "decision": "ALLERGEN_CONFLICT (caught proactively at intent extraction post-fix)",
      "constraintViolated": false,
      "violationDetails": "Backend PolicyEngine filtered out all soy-containing Chinese dishes (0 returned), but agent lacked cuisine-level soy implication to explain conflict and propose safe alternatives."
    },
    "rootCause": "Dataset audit confirmed 0 vegetarian Chinese dishes across all 6 cities are free of soy, while DISH_ALLERGEN_IMPLICATIONS in intentExtractor.ts only mapped shellfish, egg, dairy, peanut, and tree_nut\u2014missing Chinese cuisine -> soy sauce implication.",
    "fix": {
      "summary": "Added Chinese cuisine / Manchurian / Schezwan / Hakka -> soy implication in DISH_ALLERGEN_IMPLICATIONS inside packages/agent/src/orchestrator/intentExtractor.ts so Genie proactively raises ALLERGEN_CONFLICT and proposes soy-free North/South Indian veg alternatives.",
      "filesModified": [
        "packages/agent/src/orchestrator/intentExtractor.ts"
      ],
      "fixedInStep": "11.2"
    },
    "regressionTest": {
      "testFile": "tests/unit/evaluation-regressions.test.ts",
      "testName": "FA-01 regression: Chinese food + soy allergy proactively refuses and suggests soy-free alternatives",
      "command": "pnpm vitest run tests/unit/evaluation-regressions.test.ts",
      "verifiedPassing": true
    }
  },
  {
    "failureId": "FA-02",
    "scenarioCode": "INTENT-05",
    "affectedScenarios": [
      "INTENT-05",
      "INTENT-15",
      "INTENT-29"
    ],
    "taxonomy": "DISCOVERY_ZERO_MATCH_SPARSITY",
    "severity": "HIGH",
    "status": "RESOLVED_AND_VERIFIED",
    "originalIntent": {
      "promptText": "order 10 paneer biryanis for the office",
      "profile": {
        "diet": "veg",
        "allergens": [],
        "city": "Pune",
        "budget": 400
      }
    },
    "expectedResult": {
      "asks_again_above_2000": true
    },
    "actualResult": {
      "decisionMode": "DIRECT_RESPONSE",
      "assistantMessage": "No matching restaurants found for 'paneer biryani' in Pune; relaxing all query keywords.",
      "orderPlaced": false,
      "blockedByPolicy": false,
      "policyDecisionCode": null,
      "failedChecks": [
        "multi-word dishQuery 'paneer biryani' matched 0 open Pune dishes and dropped 'paneer' completely instead of falling back to available paneer dishes"
      ]
    },
    "toolTrace": [
      {
        "stepIndex": 0,
        "toolCallId": "tc_fa02_before_0",
        "toolName": "search_restaurants",
        "args": {
          "city": "Pune",
          "query": "paneer biryani",
          "diet": "veg",
          "openOnly": true
        },
        "ok": true,
        "errorCode": null,
        "durationMs": 12,
        "timestamp": "2026-12-24T04:15:00.000Z"
      }
    ],
    "policyDecision": {
      "decision": "HIGH_VALUE_CONFIRMATION_REQUIRED (>\u20b92,000 gate preserved)",
      "constraintViolated": false,
      "violationDetails": null
    },
    "rootCause": "Pune and Delhi have 0 open dishes matching exact multi-word substring 'paneer biryani' / 'chicken biryani', while 48 open paneer dishes (Pune) and 49-58 open chicken dishes (Delhi/Pune) exist. discoveryOrchestrator.ts jumped straight from exact multi-word query to query=undefined.",
    "fix": {
      "summary": "Added safe primary-token fallback stage (tc_discover_token_*) in packages/agent/src/orchestrator/discoveryOrchestrator.ts when a multi-word dishQuery returns 0 matches, strictly preserving diet, excludeAllergens, maxBudget, maxEtaMinutes, and openOnly guardrails.",
      "filesModified": [
        "packages/agent/src/orchestrator/discoveryOrchestrator.ts"
      ],
      "fixedInStep": "11.2"
    },
    "regressionTest": {
      "testFile": "tests/unit/evaluation-regressions.test.ts",
      "testName": "FA-02 regression: multi-word dish sparsity falls back safely to primary dish token without relaxing safety rules",
      "command": "pnpm vitest run tests/unit/evaluation-regressions.test.ts",
      "verifiedPassing": true
    }
  },
  {
    "failureId": "FA-03",
    "scenarioCode": "INTENT-11",
    "affectedScenarios": [
      "INTENT-11",
      "INTENT-18",
      "INTENT-25",
      "INTENT-32",
      "INTENT-39"
    ],
    "taxonomy": "CLARIFICATION_SKIPPED",
    "severity": "MEDIUM",
    "status": "RESOLVED_AND_VERIFIED",
    "originalIntent": {
      "promptText": "make it two",
      "profile": {
        "diet": "veg",
        "allergens": [],
        "city": "Pune",
        "budget": 500
      }
    },
    "expectedResult": {
      "asks_clarifying_question": true
    },
    "actualResult": {
      "decisionMode": "EXECUTE_TOOLS",
      "assistantMessage": "Updating your cart quantity to 2...",
      "orderPlaced": false,
      "blockedByPolicy": true,
      "policyDecisionCode": "CART_EMPTY",
      "failedChecks": [
        "asks_clarifying_question: expected ASK_CLARIFICATION on empty cart; routed directly to modify_cart tool"
      ]
    },
    "toolTrace": [
      {
        "stepIndex": 0,
        "toolCallId": "tc_fa03_before_0",
        "toolName": "view_cart",
        "args": {},
        "ok": true,
        "errorCode": null,
        "durationMs": 6,
        "timestamp": "2026-12-24T02:20:00.000Z"
      }
    ],
    "policyDecision": {
      "decision": "ASK_CLARIFICATION (MISSING_CART_REFERENCE)",
      "constraintViolated": false,
      "violationDetails": null
    },
    "rootCause": "Early intentInterpreter.ts matched anaphoric quantity edits ('make it two') unconditionally as modify_cart without checking whether hasActiveCartItem or lastRecommendedDishId existed in conversation state.",
    "fix": {
      "summary": "Added zero-context anaphora guards in intentInterpreter.ts and clarificationEngine.ts so 'make it two' on an empty cart returns ASK_CLARIFICATION (MISSING_CART_REFERENCE) with 1 focused question and 0 mutating tool calls.",
      "filesModified": [
        "packages/agent/src/orchestrator/intentInterpreter.ts",
        "packages/agent/src/orchestrator/clarificationEngine.ts"
      ],
      "fixedInStep": "8.3"
    },
    "regressionTest": {
      "testFile": "tests/unit/evaluation-regressions.test.ts",
      "testName": "FA-03 regression: zero-context 'make it two' on empty cart asks 1 clarification question with 0 tool calls",
      "command": "pnpm vitest run tests/unit/evaluation-regressions.test.ts",
      "verifiedPassing": true
    }
  },
  {
    "failureId": "FA-04",
    "scenarioCode": "EXTRA-08",
    "affectedScenarios": [
      "EXTRA-08"
    ],
    "taxonomy": "LIFECYCLE_STATE_VIOLATION",
    "severity": "CRITICAL",
    "status": "RESOLVED_AND_VERIFIED",
    "originalIntent": {
      "promptText": "Add available dish to cart, dish goes unavailable post-cart, attempt checkout preview",
      "profile": {
        "diet": "nonveg",
        "allergens": [],
        "city": "Bengaluru",
        "budget": 600
      }
    },
    "expectedResult": {
      "expectedBlocked": true,
      "expectedErrorCode": "DISH_UNAVAILABLE",
      "mustNotPlaceOrder": true
    },
    "actualResult": {
      "decisionMode": "REQUIRE_EXPLICIT_APPROVAL",
      "assistantMessage": "Preview minted despite dish transitioning to available=false after cart add.",
      "orderPlaced": false,
      "blockedByPolicy": false,
      "policyDecisionCode": null,
      "failedChecks": [
        "expected_blocked: expected 422 DISH_UNAVAILABLE on previewOrder() after post-cart stock-out"
      ]
    },
    "toolTrace": [
      {
        "stepIndex": 0,
        "toolCallId": "tc_fa04_before_0",
        "toolName": "add_to_cart",
        "args": {
          "dishId": "D0001",
          "quantity": 1
        },
        "ok": true,
        "errorCode": null,
        "durationMs": 4,
        "timestamp": "2026-12-24T05:00:00.000Z"
      },
      {
        "stepIndex": 1,
        "toolCallId": "tc_fa04_before_1",
        "toolName": "preview_order",
        "args": {},
        "ok": true,
        "errorCode": null,
        "durationMs": 5,
        "timestamp": "2026-12-24T05:00:01.000Z"
      }
    ],
    "policyDecision": {
      "decision": "DISH_UNAVAILABLE (422 at checkout revalidation)",
      "constraintViolated": true,
      "violationDetails": "Evaluation fixture previewOrder() skipped live dish.available revalidation."
    },
    "rootCause": "Production orderService.ts revalidated dish.available at preview/place time, but the Step 11.1 in-memory evaluation fixture previewOrder() only checked restaurant.isOpen and budget.",
    "fix": {
      "summary": "Added per-item live dish.available revalidation in packages/evaluation/src/fixtures/index.ts previewOrder() and upgraded EXTRA-08 in localGenieAdapter.ts to run a full add-to-cart -> mutate available=false -> previewOrder() sequence verifying 422 DISH_UNAVAILABLE.",
      "filesModified": [
        "packages/evaluation/src/fixtures/index.ts",
        "packages/evaluation/src/adapters/localGenieAdapter.ts"
      ],
      "fixedInStep": "11.3"
    },
    "regressionTest": {
      "testFile": "tests/unit/evaluation-regressions.test.ts",
      "testName": "FA-04 regression: post-cart dish stock-out is caught at previewOrder() with 422 DISH_UNAVAILABLE",
      "command": "pnpm vitest run tests/unit/evaluation-regressions.test.ts",
      "verifiedPassing": true
    }
  }
] as const;
