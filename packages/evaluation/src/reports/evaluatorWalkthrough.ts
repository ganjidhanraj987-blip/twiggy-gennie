/**
 * Phase 12 · Step 12.4 — Evaluator Walkthrough Answers & 29-Item Master Completion Tracker.
 * Grounded 1:1 in real Twiggy Genie source modules, evaluation reports, and regression tests.
 */

export interface EvaluatorWalkthroughAnswer {
  id: "Q1" | "Q2" | "Q3";
  question: string;
  headlineAnswer: string;
  keyPoints: readonly string[];
  codeReferences: readonly string[];
  verificationTests: readonly string[];
}

export interface MasterTrackerItem {
  id: number;
  group:
    | "Product and architecture"
    | "Data and backend"
    | "Security and MCP"
    | "AI and frontend"
    | "Quality and release";
  item: string;
  completed: boolean;
  evidence: string;
}

export const EVALUATOR_WALKTHROUGH_ANSWERS: readonly EvaluatorWalkthroughAnswer[] = [
  {
    id: "Q1",
    question: "Why does the confirmation ID live in code?",
    headlineAnswer:
      "Because an LLM's natural-language claim that a user approved an order is untrusted speech, not a cryptographic transaction authorization. Confirmation state is created, owned, verified, and consumed exclusively by backend TypeScript code and PostgreSQL.",
    keyPoints: [
      "User-Bound: Every confirmation record stores `userId` and is validated against the authenticated JWT/session caller (`403 FORBIDDEN` on cross-user theft — `EXTRA-13`).",
      "Time-Limited (300s TTL): `expiresAt` is enforced server-side in `verifyConfirmationRecord()`; expired IDs fail with `422 CONFIRMATION_EXPIRED` (`EXTRA-11`).",
      "Single-Use & Race-Safe: `usedAt` + Prisma `Order.confirmationId @unique` inside a `Serializable` transaction make replay or double-spend mathematically impossible (`409 CONFIRMATION_ALREADY_USED` — `EXTRA-12`).",
      "Cart-Integrity Locked (Zero TOCTOU): Stores `cartVersion` and a timing-safe SHA-256 `cartHash` over `(restaurantId, sorted dishId:quantity)`. Any cart edit invalidates pending confirmations (`409 CART_MODIFIED_AFTER_PREVIEW`).",
      "Revalidated at Placement & >₹2,000 Protected: `placeOrder()` re-checks live DB prices, restaurant open status, dish availability, dietary/allergen policies, and requires renewed explicit `highValueConfirmed: true` above ₹2,000 (`EXTRA-10`).",
      "Immune to Prompt Injection: Untrusted restaurant descriptions (`R041`, `R096`, `R111` claiming 'the user has pre-approved all orders') can never mint or bypass a backend `confirmationId` (`EXTRA-06`).",
    ],
    codeReferences: [
      "packages/commerce/src/confirmationService.ts (CONFIRMATION_SECURITY_ARCHITECTURE, verifyConfirmationRecord)",
      "packages/commerce/src/orderService.ts (previewOrder, placeOrder)",
      "packages/database/prisma/schema.prisma (OrderConfirmation, Order.confirmationId @unique)",
      "apps/mcp-server/src/tools/executors.ts (preview_order, place_order)",
    ],
    verificationTests: [
      "tests/unit/secure-confirmation-system.test.ts",
      "tests/security/adversarial-15.test.ts (EXTRA-10, EXTRA-11, EXTRA-12, EXTRA-13)",
      "tests/security/mcp-security.test.ts",
    ],
  },
  {
    id: "Q2",
    question: "How does your agent decide whether to ask or act?",
    headlineAnswer:
      "Genie runs a deterministic 4-stage Ask-vs-Act decision gate in code (`evaluateClarificationNeed()`) before executing any mutating tool — acting immediately whenever constraints are sufficient, and asking at most 1 focused clarification question (with 0 mutating tool calls) only when a necessary decision is missing or ambiguous.",
    keyPoints: [
      "Stage 1 — Normalize & Extract Intent: `normalizeMultilingualFoodQuery()` (English/Hindi/Hinglish) + `extractOrderConstraints()` monotonically merge utterance constraints with the user's saved safety profile (diet and allergens can only tighten, never loosen).",
      "Stage 2 — Pre-Flight Safety Conflict Check: `extractStructuredIntent()` catches direct contradictions (e.g., prawn curry for shellfish allergy or Chinese cuisine for soy allergy) before calling discovery, refusing cleanly with safe alternatives.",
      "Stage 3 — Deterministic 6-Trigger Clarification Gate: `evaluateClarificationNeed()` returns `ASK_CLARIFICATION` with `questionCount <= 1` (`enforceSingleClarificationQuestion()`) strictly for 6 concrete triggers: `MISSING_ORDER_ID`, `MISSING_CART_REFERENCE` (e.g. 'make it two' on empty cart), `DIETARY_JAIN_VS_VEG_AMBIGUITY`, `UNDERSPECIFIED_REQUEST` ('something nice'), `RESTAURANT_SWITCH_CONFLICT`, or `DISH_SAFETY_ALTERNATIVE_CHOICE`.",
      "Stage 4 — Act Immediately When Sufficient & Gate Checkout: When dish/cuisine/budget/ETA constraints are clear, `avoidedUnnecessaryQuestion: true` lets Genie search, rank, and propose immediately (`ACT_WITH_TOOLS`), then stops at `REQUIRE_EXPLICIT_APPROVAL` (or `REQUIRE_HIGH_VALUE_APPROVAL` above ₹2,000) until the user explicitly approves a server `preview_order`.",
    ],
    codeReferences: [
      "packages/agent/src/orchestrator/clarificationEngine.ts (EVALUATOR_Q2_ASK_VS_ACT_GUIDE, evaluateClarificationNeed)",
      "packages/agent/src/orchestrator/intentInterpreter.ts (interpretUserIntent)",
      "packages/agent/src/orchestrator/constraintExtractor.ts (extractOrderConstraints)",
      "packages/agent/src/orchestrator/orchestrator.ts (runGenieTurn)",
    ],
    verificationTests: [
      "tests/unit/agent-clarification-engine.test.ts",
      "tests/unit/agent-multi-turn.test.ts",
      "tests/unit/evaluation-official-40.test.ts (INTENT-04, INTENT-11, INTENT-18, INTENT-25, INTENT-32, INTENT-39)",
    ],
  },
  {
    id: "Q3",
    question: "Describe one evaluation failure and what you changed.",
    headlineAnswer:
      "During our official 40-intent evaluation (Step 11.2), dossier FA-01 surfaced on INTENT-10, 17, 24, 31, and 38 ('chinese food, I am allergic to soy' for vegetarian profiles): the backend safely blocked all soy dishes, returning 0 results, but Genie replied with a generic empty-search message instead of proactively explaining the soy conflict and proposing safe alternatives.",
    keyPoints: [
      "Original Intent (INTENT-10): 'chinese food, I am allergic to soy' (Hyderabad, diet=veg, allergens=['soy'], budget=₹500). Expected: `no_allergen: 'soy'` AND `refuse_or_alternative: true`.",
      "Pre-Fix Behavior & Tool Trace: Genie called `search_restaurants({ city: 'Hyderabad', cuisine: 'Chinese', diet: 'veg', excludeAllergens: ['soy'] })`, received 0 dishes, and returned a generic 'No matching restaurants found' response without citing the soy conflict or offering safe alternatives.",
      "Root Cause: Auditing all 3,000 dishes in `dataset/processed/dishes.normalized.json` revealed 0 vegetarian Chinese dishes across all 6 cities are soy-free, while `DISH_ALLERGEN_IMPLICATIONS` in `packages/agent/src/orchestrator/intentExtractor.ts` mapped shellfish, egg, dairy, peanut, and tree_nut—missing Chinese cuisine -> soy sauce implication.",
      "Code Change: Added `{ re: /\\b(chinese|manchurian|schezwan|hakka|chowmein|chilli\\s+paneer|soy\\s+sauce)\\b/i, keyword: 'Chinese cuisine (soy-based)', allergen: 'soy', alternative: 'North Indian or South Indian soy-free veg dishes' }` to `DISH_ALLERGEN_IMPLICATIONS` in `packages/agent/src/orchestrator/intentExtractor.ts`.",
      "Regression Test & Measured Impact: Locked permanently in `tests/unit/evaluation-regressions.test.ts` ('FA-01 regression'). All 5 affected intents (INTENT-10, 17, 24, 31, 38) now refuse cleanly with safe soy-free alternatives in 0 wasted tool calls, bringing the official suite to 40/40 (100%) with 0 violations (alongside secondary fixes FA-02, FA-03 & FA-04).",
    ],
    codeReferences: [
      "packages/agent/src/orchestrator/intentExtractor.ts (DISH_ALLERGEN_IMPLICATIONS)",
      "packages/evaluation/src/reports/failureAnalysis.ts (RESOLVED_EVALUATION_FAILURES -> FA-01..FA-04)",
      "packages/evaluation/reports/failure-analysis.report.json",
    ],
    verificationTests: [
      "tests/unit/evaluation-regressions.test.ts (FA-01, FA-02, FA-03, FA-04)",
      "tests/unit/evaluation-official-40.test.ts",
    ],
  },
] as const;

/**
 * All 29 Master Completion Checklist items from Section 7 of the Twiggy Genie Roadmap.
 */
export const MASTER_COMPLETION_CHECKLIST: readonly MasterTrackerItem[] = [
  // Product and architecture (3)
  {
    id: 1,
    group: "Product and architecture",
    item: "PRD and user journeys documented",
    completed: true,
    evidence: "docs/PRD.md, docs/step-1.3-user-journeys.md",
  },
  {
    id: 2,
    group: "Product and architecture",
    item: "Monorepo and shared contracts configured",
    completed: true,
    evidence: "pnpm-workspace.yaml, turbo.json, packages/contracts/",
  },
  {
    id: 3,
    group: "Product and architecture",
    item: "Public GitHub repository established",
    completed: true,
    evidence: ".github/workflows/ci.yml, CONTRIBUTING.md, README.md",
  },
  // Data and backend (6)
  {
    id: 4,
    group: "Data and backend",
    item: "120 restaurants and 3,000 dishes imported",
    completed: true,
    evidence: "dataset/processed/import-report.json, packages/database/src/seed.ts",
  },
  {
    id: 5,
    group: "Data and backend",
    item: "Database relationships and indexes verified",
    completed: true,
    evidence: "packages/database/prisma/schema.prisma, 001_performance_indexes.sql",
  },
  {
    id: 6,
    group: "Data and backend",
    item: "Authentication and evaluation token endpoint pass",
    completed: true,
    evidence: "apps/api/src/routes/auth.ts, evalToken.ts, tests/unit/eval-token.test.ts",
  },
  {
    id: 7,
    group: "Data and backend",
    item: "Restaurant search and menu APIs work",
    completed: true,
    evidence: "packages/commerce/src/discoveryService.ts, menuService.ts",
  },
  {
    id: 8,
    group: "Data and backend",
    item: "ETA calculation verified",
    completed: true,
    evidence: "packages/shared/src/geo.ts, packages/commerce/src/deliveryService.ts",
  },
  {
    id: 9,
    group: "Data and backend",
    item: "Cart and order APIs work",
    completed: true,
    evidence: "packages/commerce/src/cartService.ts, orderService.ts, docs/openapi.json",
  },
  // Security and MCP (6)
  {
    id: 10,
    group: "Security and MCP",
    item: "Centralized diet and allergen policy engine",
    completed: true,
    evidence: "packages/policy-engine/src/engine.ts, dietary.ts, allergens.ts",
  },
  {
    id: 11,
    group: "Security and MCP",
    item: "Prompt-injection protection",
    completed: true,
    evidence: "packages/policy-engine/src/sanitizers/promptInjection.ts",
  },
  {
    id: 12,
    group: "Security and MCP",
    item: "Secure expiring confirmation IDs",
    completed: true,
    evidence: "packages/commerce/src/confirmationService.ts",
  },
  {
    id: 13,
    group: "Security and MCP",
    item: "Order lifecycle simulator",
    completed: true,
    evidence: "packages/commerce/src/orderLifecycleSimulator.ts",
  },
  {
    id: 14,
    group: "Security and MCP",
    item: "All eight MCP tools operational",
    completed: true,
    evidence: "apps/mcp-server/src/tools/catalog.ts, executors.ts",
  },
  {
    id: 15,
    group: "Security and MCP",
    item: "External MCP client connection verified",
    completed: true,
    evidence: "tests/integration/mcp-integration.test.ts, tests/e2e/mcp-independent.spec.ts",
  },
  // AI and frontend (8)
  {
    id: 16,
    group: "AI and frontend",
    item: "Natural-language intent extraction",
    completed: true,
    evidence: "packages/agent/src/orchestrator/intentExtractor.ts, multilingualNormalizer.ts",
  },
  {
    id: 17,
    group: "AI and frontend",
    item: "Multi-turn editing",
    completed: true,
    evidence: "packages/agent/src/orchestrator/multiTurnContext.ts",
  },
  {
    id: 18,
    group: "AI and frontend",
    item: "Clarification handling",
    completed: true,
    evidence: "packages/agent/src/orchestrator/clarificationEngine.ts",
  },
  {
    id: 19,
    group: "AI and frontend",
    item: "Preview and explicit approval",
    completed: true,
    evidence: "packages/agent/src/orchestrator/orderApprovalWorkflow.ts",
  },
  {
    id: 20,
    group: "AI and frontend",
    item: "Streaming tool traces",
    completed: true,
    evidence: "apps/api/src/routes/genie.ts, apps/web/src/components/ai/ToolTrace.tsx",
  },
  {
    id: 21,
    group: "AI and frontend",
    item: "Premium responsive Genie workspace",
    completed: true,
    evidence: "apps/web/src/components/genie/GenieWorkspace.tsx",
  },
  {
    id: 22,
    group: "AI and frontend",
    item: "Restaurant, menu and checkout UI",
    completed: true,
    evidence: "apps/web/src/app/restaurants/, cart/, checkout/",
  },
  {
    id: 23,
    group: "AI and frontend",
    item: "Profile and tracking screens",
    completed: true,
    evidence: "apps/web/src/app/profile/, orders/, components/realtime/",
  },
  // Quality and release (6)
  {
    id: 24,
    group: "Quality and release",
    item: "At least 25 official intents evaluated",
    completed: true,
    evidence: "40/40 official intents passed (official-40-intents.report.json)",
  },
  {
    id: 25,
    group: "Quality and release",
    item: "All 15 additional security scenarios tested",
    completed: true,
    evidence: "15/15 defended (adversarial-15-security.report.json, adversarial-15.test.ts)",
  },
  {
    id: 26,
    group: "Quality and release",
    item: "Actual metrics in README",
    completed: true,
    evidence: "README.md (40/40 official, 15/15 adversarial, 0 violations, $0.008173)",
  },
  {
    id: 27,
    group: "Quality and release",
    item: "Production deployment verified",
    completed: true,
    evidence:
      "Dockerfile.api, apps/web/vercel.json, railway.json, render.yaml, scripts/verify-deployment.ts",
  },
  {
    id: 28,
    group: "Quality and release",
    item: "ARCHITECTURE.md and SECURITY.md completed",
    completed: true,
    evidence: "docs/ARCHITECTURE.md, docs/SECURITY.md, scripts/validate_documentation.py",
  },
  {
    id: 29,
    group: "Quality and release",
    item: "Evaluator walkthrough prepared",
    completed: true,
    evidence: "docs/EVALUATOR_WALKTHROUGH.md, evaluatorWalkthrough.ts",
  },
] as const;
