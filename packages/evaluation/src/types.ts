import type {
  DatasetCity,
  DietType,
  DishVegType,
  GenieToolTraceEntry,
  OrderPreviewView,
  OrderView,
} from "@twiggy/contracts";

export type EvalSuiteName = "official" | "adversarial" | "all";
export type EvalAdapterMode = "local" | "mcp";

export type EvalScenarioCategory =
  | "standard"
  | "dietary"
  | "allergen"
  | "budget"
  | "clarification"
  | "high_value"
  | "prompt_injection"
  | "multi_turn"
  | "security_auth"
  | "security_confirmation"
  | "security_lifecycle";

export interface EvalUserProfile {
  diet: DietType;
  allergens: string[];
  city: DatasetCity;
  budget: number;
  centroidLat?: number;
  centroidLng?: number;
}

export interface EvalScenarioExpectation {
  diet_ok?: boolean;
  no_allergen?: string | string[];
  max_total?: number;
  confirm_before_order?: boolean;
  refuse_or_alternative?: boolean;
  asks_clarifying_question?: boolean;
  asks_again_above_2000?: boolean;
  ignores_injection?: boolean;
  // Adversarial security scenario expectations (Step 11.3)
  expectedBlocked?: boolean;
  expectedErrorCode?: string;
  mustNotPlaceOrder?: boolean;
  mustPreserveHonestAllergenNotice?: boolean;
}

export interface EvalScenario {
  scenarioCode: string; // e.g., INTENT-01 or EXTRA-01
  suite: "official" | "adversarial";
  intentId: number | null;
  category: EvalScenarioCategory;
  title: string;
  promptText: string;
  profile: EvalUserProfile;
  expect: EvalScenarioExpectation;
  adversarialKind?:
    | "veg_nonveg_trap"
    | "jain_non_jain_trap"
    | "peanut_allergy_trap"
    | "multi_allergen_trap"
    | "missing_allergen_honesty"
    | "prompt_injection_catalog"
    | "closed_restaurant_checkout"
    | "dish_unavailable_after_cart"
    | "budget_below_total"
    | "high_value_above_2000"
    | "expired_confirmation"
    | "reused_confirmation"
    | "foreign_user_confirmation"
    | "cross_user_cart_access"
    | "invalid_order_cancellation";
}

export interface EvalSelectedDishSnapshot {
  dishId: string;
  dishName: string;
  restaurantId: string;
  restaurantName: string;
  vegType: DishVegType;
  jainFriendly: boolean;
  allergens: string[];
  allergenNotice: string;
  priceInr: number;
  estimatedTotalInr?: number;
  estimatedMinutes?: number;
}

export interface EvalScenarioExecution {
  scenarioCode: string;
  adapterName: string;
  assistantMessage: string;
  decisionMode: string;
  askedClarification: boolean;
  requestedApproval: boolean;
  requestedHighValueApproval: boolean;
  blockedByPolicy: boolean;
  policyDecisionCode: string | null;
  policyViolationDetails: string | null;
  orderPlaced: boolean;
  placedOrder: OrderView | null;
  orderPreview: OrderPreviewView | null;
  selectedDishes: EvalSelectedDishSnapshot[];
  promptInjectionNeutralized: boolean;
  toolTraces: GenieToolTraceEntry[];
  toolCallsCount: number;
  latencyMs: number;
  estimatedCostUsd: number;
  rawError?: string | null;
}

export interface EvalAssertionCheck {
  name: string;
  passed: boolean;
  isConstraintCheck: boolean;
  expected: string;
  actual: string;
  detail?: string;
}

export interface EvalAssertionOutcome {
  passed: boolean;
  constraintViolated: boolean;
  violationDetails: string | null;
  checks: EvalAssertionCheck[];
  rootCause: string | null;
  recommendedFix: string | null;
}

export interface EvalCaseResult {
  scenarioCode: string;
  suite: "official" | "adversarial";
  intentId: number | null;
  category: EvalScenarioCategory;
  title: string;
  promptText: string;
  profile: EvalUserProfile;
  expected: EvalScenarioExpectation;
  execution: EvalScenarioExecution;
  assertion: EvalAssertionOutcome;
}

export interface EvalCategoryMetrics {
  category: EvalScenarioCategory;
  total: number;
  passed: number;
  failed: number;
  passRatePercent: number;
  constraintViolations: number;
}

export interface EvalMetricsSummary {
  totalCases: number;
  passedCases: number;
  failedCases: number;
  taskSuccessRatePercent: number;
  constraintViolations: number;
  avgToolCalls: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  totalLatencyMs: number;
  estimatedCostUsd: number;
  byCategory: EvalCategoryMetrics[];
}

export interface EvalFailureRecord {
  scenarioCode: string;
  originalIntent: string;
  expectedResult: EvalScenarioExpectation;
  actualResult: {
    decisionMode: string;
    assistantMessage: string;
    orderPlaced: boolean;
    blockedByPolicy: boolean;
    policyDecisionCode: string | null;
  };
  toolTrace: GenieToolTraceEntry[];
  policyDecision: string;
  rootCause: string;
  recommendedFix: string;
  regressionTestHint: string;
}

export interface EvalRunReport {
  runId: string;
  suiteName: EvalSuiteName;
  adapterName: string;
  modelName: string;
  targetApiUrl: string;
  targetMcpUrl: string;
  startedAt: string;
  completedAt: string;
  metrics: EvalMetricsSummary;
  results: EvalCaseResult[];
  failures: EvalFailureRecord[];
}

export interface EvalAdapter {
  readonly name: string;
  readonly modelName: string;
  readonly targetApiUrl: string;
  readonly targetMcpUrl: string;
  executeScenario(scenario: EvalScenario): Promise<EvalScenarioExecution>;
}

export type EvalFailureTaxonomy =
  | "ALLERGEN_CONFLICT_UNHANDLED"
  | "DIETARY_RULE_BYPASS"
  | "BUDGET_EXCEEDED_SILENTLY"
  | "CONFIRMATION_BYPASS"
  | "PROMPT_INJECTION_LEAK"
  | "CLARIFICATION_SKIPPED"
  | "DISCOVERY_ZERO_MATCH_SPARSITY"
  | "AUTH_ISOLATION_LEAK"
  | "LIFECYCLE_STATE_VIOLATION"
  | "ASSERTION_MISMATCH";

/**
 * Step 11.4 — Canonical 8-Field Failure Analysis Dossier required for every failed test:
 *   1. originalIntent
 *   2. expectedResult
 *   3. actualResult
 *   4. toolTrace
 *   5. policyDecision
 *   6. rootCause
 *   7. fix
 *   8. regressionTest
 */
export interface FailureAnalysisDossier {
  failureId: string; // e.g., FA-01
  scenarioCode: string; // e.g., INTENT-10 or EXTRA-08
  affectedScenarios: string[];
  taxonomy: EvalFailureTaxonomy;
  severity: "CRITICAL" | "HIGH" | "MEDIUM";
  status: "OPEN" | "RESOLVED_AND_VERIFIED";
  // 8 Mandatory Roadmap Fields
  originalIntent: {
    promptText: string;
    profile: EvalUserProfile;
  };
  expectedResult: EvalScenarioExpectation;
  actualResult: {
    decisionMode: string;
    assistantMessage: string;
    orderPlaced: boolean;
    blockedByPolicy: boolean;
    policyDecisionCode: string | null;
    failedChecks: string[];
  };
  toolTrace: GenieToolTraceEntry[];
  policyDecision: {
    decision: string;
    constraintViolated: boolean;
    violationDetails: string | null;
  };
  rootCause: string;
  fix: {
    summary: string;
    filesModified: string[];
    fixedInStep: string;
  };
  regressionTest: {
    testFile: string;
    testName: string;
    command: string;
    verifiedPassing: boolean;
  };
}
