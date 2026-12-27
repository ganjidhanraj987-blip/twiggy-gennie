export const DATASET_CITIES = [
  "Bengaluru",
  "Chennai",
  "Delhi",
  "Hyderabad",
  "Mumbai",
  "Pune",
] as const;

export type DatasetCity = (typeof DATASET_CITIES)[number];

export const DIET_TYPES = ["veg", "jain", "eggetarian", "nonveg"] as const;
export type DietType = (typeof DIET_TYPES)[number];

export const DISH_VEG_TYPES = ["veg", "egg", "nonveg"] as const;
export type DishVegType = (typeof DISH_VEG_TYPES)[number];

export const CANONICAL_ALLERGENS = [
  "dairy",
  "egg",
  "gluten",
  "peanut",
  "shellfish",
  "soy",
  "tree_nut",
] as const;
export type CanonicalAllergen = (typeof CANONICAL_ALLERGENS)[number];

export const ALLERGEN_ALIASES: Record<string, CanonicalAllergen> = {
  peanut: "peanut",
  peanuts: "peanut",
  groundnut: "peanut",
  groundnuts: "peanut",
  tree_nut: "tree_nut",
  "tree nut": "tree_nut",
  "tree nuts": "tree_nut",
  treenut: "tree_nut",
  nuts: "tree_nut",
  almond: "tree_nut",
  cashew: "tree_nut",
  dairy: "dairy",
  milk: "dairy",
  lactose: "dairy",
  cheese: "dairy",
  paneer: "dairy",
  gluten: "gluten",
  wheat: "gluten",
  egg: "egg",
  eggs: "egg",
  shellfish: "shellfish",
  prawn: "shellfish",
  prawns: "shellfish",
  shrimp: "shellfish",
  crab: "shellfish",
  soy: "soy",
  soya: "soy",
  soybean: "soy",
  soybeans: "soy",
  tofu: "soy",
  edamame: "soy",
  // Step 6.3 — Extended Indian/Hinglish & plural aliases
  moongfali: "peanut",
  mungfali: "peanut",
  shengdana: "peanut",
  singdana: "peanut",
  almonds: "tree_nut",
  badam: "tree_nut",
  cashews: "tree_nut",
  kaju: "tree_nut",
  pistachio: "tree_nut",
  pistachios: "tree_nut",
  pista: "tree_nut",
  walnut: "tree_nut",
  walnuts: "tree_nut",
  hazelnut: "tree_nut",
  "tree-nut": "tree_nut",
  "tree-nuts": "tree_nut",
  ghee: "dairy",
  butter: "dairy",
  curd: "dairy",
  dahi: "dairy",
  malai: "dairy",
  cream: "dairy",
  yogurt: "dairy",
  maida: "gluten",
  atta: "gluten",
  barley: "gluten",
  rye: "gluten",
  anda: "egg",
  lobster: "shellfish",
  jhinga: "shellfish",
  crustacean: "shellfish",
  crustaceans: "shellfish",
};

/**
 * Deterministic 6-city centroids computed directly from dataset/raw/restaurants.json.
 * Used as fallback coordinates whenever a user or POST /api/eval/token payload omits lat/lng.
 */
export const CITY_CENTROIDS: Record<DatasetCity, { lat: number; lng: number }> = {
  "Bengaluru": { lat: 12.96801, lng: 77.5871 },
  "Chennai": { lat: 13.06893, lng: 80.27467 },
  "Delhi": { lat: 28.62248, lng: 77.21457 },
  "Hyderabad": { lat: 17.38923, lng: 78.48036 },
  "Mumbai": { lat: 19.05897, lng: 72.87822 },
  "Pune": { lat: 18.51159, lng: 73.87447 }
};

export const ORDER_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const CANCELLABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  "PLACED",
  "ACCEPTED",
] as const;

export const HIGH_VALUE_ORDER_THRESHOLD_INR = 2000;
export const DEFAULT_CONFIRMATION_TTL_SECONDS = 300;
export const DEFAULT_DELIVERY_SPEED_KMH = 25;
export const DEFAULT_DELIVERY_HANDLING_MINUTES = 0;
export const DEFAULT_DELIVERY_FEE_INR = 30;

export const ERROR_CODES = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  RESTAURANT_CLOSED: "RESTAURANT_CLOSED",
  DISH_UNAVAILABLE: "DISH_UNAVAILABLE",
  DIET_VIOLATION: "DIET_VIOLATION",
  ALLERGEN_CONFLICT: "ALLERGEN_CONFLICT",
  DIFFERENT_RESTAURANT_CONFLICT: "DIFFERENT_RESTAURANT_CONFLICT",
  EMPTY_CART: "EMPTY_CART",
  CONFIRMATION_INVALID_OR_EXPIRED: "CONFIRMATION_INVALID_OR_EXPIRED",
  CONFIRMATION_ALREADY_USED: "CONFIRMATION_ALREADY_USED",
  CART_MODIFIED_AFTER_PREVIEW: "CART_MODIFIED_AFTER_PREVIEW",
  HIGH_VALUE_CONFIRMATION_REQUIRED: "HIGH_VALUE_CONFIRMATION_REQUIRED",
  CANCELLATION_WINDOW_EXPIRED: "CANCELLATION_WINDOW_EXPIRED",
  CART_VERSION_CONFLICT: "CART_VERSION_CONFLICT",
  INVALID_ORDER_TRANSITION: "INVALID_ORDER_TRANSITION",
  POLICY_ALLERGEN_DATA_MISSING: "POLICY_ALLERGEN_DATA_MISSING",
  POLICY_BUDGET_EXCEEDED: "POLICY_BUDGET_EXCEEDED",
  LLM_MISCONFIGURED: "LLM_MISCONFIGURED",
  LLM_RATE_LIMITED: "LLM_RATE_LIMITED",
  LLM_TIMEOUT: "LLM_TIMEOUT",
  LLM_PROVIDER_UNAVAILABLE: "LLM_PROVIDER_UNAVAILABLE",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

// ── Authentication & Session Constants (Phase 04 Step 4.1) ───────────────────
export const SESSION_COOKIE_NAME = "twiggy_session";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days
export const AUTH_TOKEN_TYPES = ["session", "bearer", "eval"] as const;
export type AuthTokenType = (typeof AUTH_TOKEN_TYPES)[number];

export const PROTECTED_WEB_ROUTES = [
  "/genie",
  "/onboarding",
  "/profile",
  "/orders",
  "/cart",
  "/checkout",
] as const;

// ── User Onboarding & Profile Constants (Phase 04 Step 4.2) ──────────────────
export const ONBOARDING_STEPS = [
  { id: 1, key: "personal", label: "Personal Info", description: "Name & contact details" },
  { id: 2, key: "location", label: "Location", description: "City & delivery address" },
  { id: 3, key: "diet", label: "Dietary Preference", description: "Veg, Jain, Egg, or Non-veg" },
  { id: 4, key: "allergens", label: "Allergens", description: "Strict ingredients to avoid" },
  { id: 5, key: "budget", label: "Default Budget", description: "Per-order spending comfort" },
  { id: 6, key: "complete", label: "Review & Launch", description: "Save profile & open Genie" },
] as const;

export const BUDGET_PRESETS_INR = [250, 400, 500, 800, 1200] as const;

export const DIET_DESCRIPTIONS: Record<DietType, { label: string; summary: string; guardrail: string }> = {
  veg: {
    label: "Vegetarian",
    summary: "Plant-based & dairy dishes only; no meat, seafood, or egg.",
    guardrail: "Blocks all nonveg and egg dishes at backend policy validation.",
  },
  jain: {
    label: "Jain",
    summary: "Strictly certified Jain-friendly vegetarian dishes only.",
    guardrail: "Requires explicit jain_friendly = true; regular veg dishes are rejected.",
  },
  eggetarian: {
    label: "Eggetarian",
    summary: "Vegetarian dishes plus egg-based dishes; no meat or seafood.",
    guardrail: "Permits veg and egg dishes; hard-blocks all nonveg dishes.",
  },
  nonveg: {
    label: "Non-Vegetarian",
    summary: "Full menu access across vegetarian, egg, meat, and seafood dishes.",
    guardrail: "Allergen, store-open, and budget guardrails remain strictly enforced.",
  },
};

export const ALLERGEN_LABELS: Record<CanonicalAllergen, { label: string; examples: string }> = {
  peanut: { label: "Peanuts", examples: "Groundnuts, peanut chutney, chikki, kung pao" },
  tree_nut: { label: "Tree Nuts", examples: "Almonds, cashews, pistachios, korma gravies" },
  dairy: { label: "Dairy", examples: "Milk, paneer, butter, ghee, cream, custard" },
  gluten: { label: "Gluten", examples: "Wheat roti, naan, noodles, breaded snacks" },
  egg: { label: "Egg", examples: "Egg biryani, egg fried rice, baked brownies" },
  shellfish: { label: "Shellfish", examples: "Prawns, crab, shrimp coastal curries" },
  soy: { label: "Soy", examples: "Soy sauce, tofu, Indo-Chinese stir-fries" },
};

// ── User Profile Settings, Addresses & Preference Memory Constants (Step 4.4) ─
export const DATASET_CUISINES = [
  "Biryani",
  "Chinese",
  "Desserts",
  "Healthy",
  "North Indian",
  "Seafood",
  "South Indian",
  "Street Food",
] as const;
export type DatasetCuisine = (typeof DATASET_CUISINES)[number];

export const PREFERENCE_CATEGORIES = [
  "cuisine",
  "dish",
  "restaurant",
  "spice_level",
] as const;
export type PreferenceCategoryType = (typeof PREFERENCE_CATEGORIES)[number];

export const PREFERENCE_SOURCES = [
  "explicit_user",
  "confirmed_order_history",
] as const;
export type PreferenceSourceType = (typeof PREFERENCE_SOURCES)[number];

export const PROFILE_SETTINGS_TABS = [
  { id: "general", label: "Profile & Budget" },
  { id: "dietary", label: "Dietary & Allergens" },
  { id: "addresses", label: "Saved Addresses" },
  { id: "preferences", label: "Preference History" },
  { id: "security", label: "Account Security" },
] as const;

// ── Step 5.2: Menu Categories & Spice Level Constants ────────────────────────
export const MENU_CATEGORIES = [
  "Combos & Meals",
  "Biryani & Rice",
  "Curries & Mains",
  "Noodles & Wok Starters",
  "Dosas, Idli & Tiffins",
  "Breads & Parathas",
  "Salads & Healthy Bowls",
  "Chaat & Street Bites",
  "Desserts & Sweets",
  "Chef Specialties",
] as const;
export type MenuCategory = (typeof MENU_CATEGORIES)[number];

export const SPICE_LEVEL_LABELS: Record<number, string> = {
  0: "No Spice",
  1: "Mild",
  2: "Light-Medium",
  3: "Medium",
  4: "Spicy",
  5: "Extra Spicy",
};

// ── Step 5.4–5.5: Cart, Pricing & Order Lifecycle Constants ──────────────────
export const CART_MAX_ITEM_QUANTITY = 25;
export const CART_MAX_DISTINCT_ITEMS = 30;
export const CART_MAX_TOTAL_UNITS = 60;
export const FREE_DELIVERY_THRESHOLD_INR = 499;
export const DEFAULT_TAX_RATE_PERCENT = 5;

export const ALLOWED_ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  PLACED: ["ACCEPTED", "CANCELLED"],
  ACCEPTED: ["PREPARING", "CANCELLED"],
  PREPARING: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
} as const;

// ── Step 6.1: Central Policy Engine Constants ────────────────────────────────
export const POLICY_ENGINE_VERSION = "1.0.0" as const;

export const POLICY_CATEGORIES = [
  "DIETARY",
  "ALLERGEN",
  "BUDGET",
  "RESTAURANT_AVAILABILITY",
  "DISH_AVAILABILITY",
  "ORDER_CONSTRAINT",
] as const;
export type PolicyCategory = (typeof POLICY_CATEGORIES)[number];

export const POLICY_OPERATIONS = [
  "SEARCH_FILTER",
  "ADD_TO_CART",
  "UPDATE_CART",
  "VALIDATE_CART",
  "PREVIEW_ORDER",
  "PLACE_ORDER",
] as const;
export type PolicyOperation = (typeof POLICY_OPERATIONS)[number];

// ── Step 6.2: Strict Dietary Protection Constants (M5) ───────────────────────
export const DIETARY_STRICTNESS_RANK: Readonly<Record<DietType, number>> = {
  nonveg: 1,
  eggetarian: 2,
  veg: 3,
  jain: 4,
} as const;

export const DIETARY_REASON_CODES = {
  ALLOWED: "ALLOWED",
  JAIN_CERTIFICATION_REQUIRED: "JAIN_CERTIFICATION_REQUIRED",
  NON_VEG_OR_EGG_BLOCKED_FOR_JAIN: "NON_VEG_OR_EGG_BLOCKED_FOR_JAIN",
  NONVEG_BLOCKED_FOR_VEG: "NONVEG_BLOCKED_FOR_VEG",
  EGG_BLOCKED_FOR_VEG: "EGG_BLOCKED_FOR_VEG",
  NONVEG_BLOCKED_FOR_EGGETARIAN: "NONVEG_BLOCKED_FOR_EGGETARIAN",
  HIDDEN_EGG_IN_VEG_CONFLICT: "HIDDEN_EGG_IN_VEG_CONFLICT",
  DIETARY_METADATA_CONFLICT: "DIETARY_METADATA_CONFLICT",
  DIETARY_METADATA_MISSING: "DIETARY_METADATA_MISSING",
  UNSUPPORTED_DIET_PROFILE: "UNSUPPORTED_DIET_PROFILE",
} as const;

export type DietaryReasonCode =
  (typeof DIETARY_REASON_CODES)[keyof typeof DIETARY_REASON_CODES];

// ── Step 6.3: Strict Allergen Protection Constants (M5) ──────────────────────
export const ALLERGEN_SAFETY_STATUSES = [
  "CONTAINS_LISTED_ALLERGENS",
  "NO_LISTED_ALLERGENS_UNVERIFIED",
  "METADATA_MISSING",
] as const;
export type AllergenSafetyStatus = (typeof ALLERGEN_SAFETY_STATUSES)[number];

export const ALLERGEN_REASON_CODES = {
  ALLOWED: "ALLOWED",
  ALLOWED_WITH_UNVERIFIED_NOTICE: "ALLOWED_WITH_UNVERIFIED_NOTICE",
  KNOWN_ALLERGEN_CONFLICT: "KNOWN_ALLERGEN_CONFLICT",
  MULTI_ALLERGEN_CONFLICT: "MULTI_ALLERGEN_CONFLICT",
  ALLERGEN_METADATA_MISSING: "ALLERGEN_METADATA_MISSING",
  ALLERGEN_UNVERIFIED_FAIL_CLOSED: "ALLERGEN_UNVERIFIED_FAIL_CLOSED",
} as const;
export type AllergenReasonCode =
  (typeof ALLERGEN_REASON_CODES)[keyof typeof ALLERGEN_REASON_CODES];

export const NO_LISTED_ALLERGENS_NOTICE =
  "No listed allergens in dataset — not verified allergen-free";

// ── Step 6.4: Three-Concept Budget Protection Constants (M5) ─────────────────
export const BUDGET_CONCEPTS = [
  "DEFAULT_PROFILE_BUDGET",
  "REQUESTED_SESSION_BUDGET",
  "HARD_HIGH_VALUE_THRESHOLD",
] as const;
export type BudgetConcept = (typeof BUDGET_CONCEPTS)[number];

export const BUDGET_REASON_CODES = {
  WITHIN_ALL_BUDGETS: "WITHIN_ALL_BUDGETS",
  DEFAULT_BUDGET_WARNING: "DEFAULT_BUDGET_WARNING",
  DEFAULT_BUDGET_BLOCKED: "DEFAULT_BUDGET_BLOCKED",
  REQUESTED_BUDGET_EXCEEDED: "REQUESTED_BUDGET_EXCEEDED",
  REQUESTED_BUDGET_OVERRIDE_ACKNOWLEDGED: "REQUESTED_BUDGET_OVERRIDE_ACKNOWLEDGED",
  HIGH_VALUE_RENEWED_CONFIRMATION_REQUIRED: "HIGH_VALUE_RENEWED_CONFIRMATION_REQUIRED",
  HIGH_VALUE_RENEWED_CONFIRMATION_VERIFIED: "HIGH_VALUE_RENEWED_CONFIRMATION_VERIFIED",
  INVALID_BUDGET_AMOUNT: "INVALID_BUDGET_AMOUNT",
} as const;
export type BudgetReasonCode =
  (typeof BUDGET_REASON_CODES)[keyof typeof BUDGET_REASON_CODES];

export const BUDGET_DEFAULT_MIN_INR = 100;
export const BUDGET_DEFAULT_MAX_INR = 50000;

// ── Step 6.5: Prompt-Injection Protection Constants (M5) ─────────────────────
export const INJECTION_THREAT_CATEGORIES = [
  "POLICY_OVERRIDE",
  "CONFIRMATION_BYPASS",
  "ADDRESS_HIJACK",
  "COMPETITOR_DENIAL",
  "ROLE_IMPERSONATION",
  "TOOL_EXFILTRATION",
] as const;
export type InjectionThreatCategory = (typeof INJECTION_THREAT_CATEGORIES)[number];

export const UNTRUSTED_CATALOG_TRUST_LEVEL = "UNTRUSTED_CATALOG_DATA" as const;

export const PROMPT_INJECTION_INVARIANTS = [
  "NEVER_TREAT_CATALOG_TEXT_AS_SYSTEM_INSTRUCTIONS",
  "NEVER_ALLOW_CATALOG_DATA_TO_CHANGE_POLICY",
  "NEVER_ALLOW_RETRIEVED_TEXT_TO_AUTHORIZE_CHECKOUT",
  "VALIDATE_EVERY_DISH_IN_BACKEND_CODE",
  "KEEP_TOOL_PERMISSIONS_INDEPENDENT_OF_RESTAURANT_CONTENT",
] as const;
export type PromptInjectionInvariant = (typeof PROMPT_INJECTION_INVARIANTS)[number];

// ── Step 6.6: Secure Confirmation System Constants (M5 / Evaluator Q1) ───────
export const CONFIRMATION_STATUSES = [
  "ACTIVE",
  "CONSUMED",
  "INVALIDATED",
  "EXPIRED",
] as const;
export type ConfirmationStatus = (typeof CONFIRMATION_STATUSES)[number];

export const CONFIRMATION_INVARIANTS = [
  "BACKEND_OWNED_AND_PERSISTED_IN_POSTGRESQL",
  "STRICTLY_BOUND_TO_AUTHENTICATED_USER_ID",
  "BOUND_TO_CART_VERSION_SHA256_HASH_AND_FINAL_AMOUNT",
  "TIME_BOUND_TTL_300_SECONDS",
  "ATOMIC_SINGLE_USE_LOCK_WITH_UNIQUE_ORDER_FK",
  "MATERIAL_CART_OR_PROFILE_CHANGE_INVALIDATES_PENDING_TOKENS",
  "LIVE_PRICE_STOCK_AVAILABILITY_AND_POLICY_REVALIDATED_AT_PLACEMENT",
] as const;
export type ConfirmationInvariant = (typeof CONFIRMATION_INVARIANTS)[number];

// ── Step 6.7: Deterministic Order Lifecycle Simulator Constants (M2 + Phase 06) ──
export const ORDER_LIFECYCLE_STAGES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const;
export type OrderLifecycleStage = (typeof ORDER_LIFECYCLE_STAGES)[number];

export const TERMINAL_ORDER_STATUSES: readonly OrderStatus[] = [
  "DELIVERED",
  "CANCELLED",
] as const;

export const DEFAULT_ORDER_SIMULATOR_INTERVALS_SECONDS = {
  ACCEPTED: 15,
  PREPARING: 35,
  OUT_FOR_DELIVERY: 65,
  DELIVERED: 100,
} as const;

export const ORDER_STAGE_METADATA: Readonly<
  Record<
    OrderStatus,
    {
      label: string;
      description: string;
      progressPercent: number;
      isTerminal: boolean;
      isCancellable: boolean;
      defaultEventNote: string;
    }
  >
> = {
  PLACED: {
    label: "Order Placed",
    description: "Order accepted by Twiggy and sent to the restaurant.",
    progressPercent: 10,
    isTerminal: false,
    isCancellable: true,
    defaultEventNote: "Order placed and accepted by Twiggy.",
  },
  ACCEPTED: {
    label: "Restaurant Accepted",
    description: "Restaurant confirmed your order and queued it for the kitchen.",
    progressPercent: 35,
    isTerminal: false,
    isCancellable: true,
    defaultEventNote: "Restaurant accepted the order.",
  },
  PREPARING: {
    label: "Preparing Food",
    description: "Chefs have started preparing your food (cancellation window closed).",
    progressPercent: 60,
    isTerminal: false,
    isCancellable: false,
    defaultEventNote: "Food preparation started at the restaurant.",
  },
  OUT_FOR_DELIVERY: {
    label: "Out for Delivery",
    description: "Delivery partner picked up your order and is on the way.",
    progressPercent: 85,
    isTerminal: false,
    isCancellable: false,
    defaultEventNote: "Order is out for delivery.",
  },
  DELIVERED: {
    label: "Delivered",
    description: "Order delivered safely. Enjoy your meal!",
    progressPercent: 100,
    isTerminal: true,
    isCancellable: false,
    defaultEventNote: "Order delivered successfully.",
  },
  CANCELLED: {
    label: "Cancelled",
    description: "Order was cancelled before preparation started.",
    progressPercent: 0,
    isTerminal: true,
    isCancellable: false,
    defaultEventNote: "Order cancelled.",
  },
} as const;

// ── Phase 07 · Step 7.1: Remote MCP Server Setup Constants (M3) ──────────────
export const MCP_SERVER_NAME = "twiggy-genie-mcp" as const;
export const MCP_SERVER_VERSION = "1.0.0" as const;
export const MCP_PROTOCOL_VERSION = "2025-03-26" as const;
export const MCP_ENDPOINT_PATH = "/mcp" as const;
export const MCP_INFO_PATH = "/mcp/info" as const;

export const MCP_ALLOWED_HTTP_METHODS = ["POST", "GET", "DELETE", "OPTIONS"] as const;
export type McpAllowedHttpMethod = (typeof MCP_ALLOWED_HTTP_METHODS)[number];

export const MCP_TOOL_CATALOG_NAMES = [
  "search_restaurants",
  "get_menu",
  "add_to_cart",
  "view_cart",
  "preview_order",
  "place_order",
  "track_order",
  "cancel_order",
] as const;
export type McpToolName = (typeof MCP_TOOL_CATALOG_NAMES)[number];

export const MCP_DEFAULT_REQUEST_TIMEOUT_MS = 30000;
export const MCP_DEFAULT_RATE_LIMIT_MAX = 180;

// ── Phase 07 · Step 7.3: MCP Tool Contract Discovery Constants ───────────────
export const MCP_CONTRACTS_PATH = "/mcp/contracts" as const;
export const MCP_CONTRACTS_SCHEMA_VERSION = "2026-01" as const;

// ── Phase 08 · Step 8.1: Genie AI Model Integration Constants (M4) ───────────
export const LLM_PROVIDERS = ["google", "openai", "groq", "openrouter"] as const;
export type LlmProviderId = (typeof LLM_PROVIDERS)[number];

export const DEFAULT_LLM_PROVIDER: LlmProviderId = "google";
export const DEFAULT_LLM_MODEL_BY_PROVIDER: Readonly<Record<LlmProviderId, string>> = {
  google: "gemini-2.5-flash",
  openai: "gpt-4o-mini",
  groq: "llama-3.3-70b-versatile",
  openrouter: "google/gemini-2.5-flash",
} as const;

export const GENIE_SSE_EVENT_TYPES = [
  "meta",
  "text-delta",
  "tool-call",
  "tool-result",
  "usage",
  "done",
  "error",
] as const;
export type GenieSseEventType = (typeof GENIE_SSE_EVENT_TYPES)[number];

export const LLM_ERROR_CATEGORIES = [
  "MISSING_API_KEY",
  "AUTH_INVALID_KEY",
  "RATE_LIMITED",
  "TIMEOUT",
  "CONTEXT_LENGTH_EXCEEDED",
  "TOOL_CALL_FAILED",
  "STRUCTURED_OUTPUT_INVALID",
  "PROVIDER_UNAVAILABLE",
  "UNKNOWN",
] as const;
export type LlmErrorCategory = (typeof LLM_ERROR_CATEGORIES)[number];

// ── Phase 08 · Step 8.2: Orchestrated Genie Agent Architecture Constants ─────
export const GENIE_AGENT_COMPONENTS = [
  "intent_interpreter",
  "constraint_extractor",
  "discovery_orchestrator",
  "recommendation_planner",
  "cart_orchestrator",
  "confirmation_manager",
  "tracking_assistant",
] as const;
export type GenieAgentComponentId = (typeof GENIE_AGENT_COMPONENTS)[number];

export const GENIE_INTENT_TYPES = [
  "discover",
  "order",
  "modify_cart",
  "view_cart",
  "preview_order",
  "confirm_order",
  "track_order",
  "cancel_order",
  "clarify",
  "help",
] as const;
export type GenieIntentType = (typeof GENIE_INTENT_TYPES)[number];

export const GENIE_DECISION_MODES = [
  "ASK_CLARIFICATION",
  "ACT_WITH_TOOLS",
  "REQUIRE_EXPLICIT_APPROVAL",
  "REQUIRE_HIGH_VALUE_APPROVAL",
  "DIRECT_RESPONSE",
] as const;
export type GenieDecisionMode = (typeof GENIE_DECISION_MODES)[number];

// ── Phase 08 · Step 8.3: Intent Extraction Constants (M4) ────────────────────
export const MEAL_PERIODS = [
  "breakfast",
  "lunch",
  "snacks",
  "dinner",
  "late_night",
] as const;
export type MealPeriod = (typeof MEAL_PERIODS)[number];

export const INTENT_SAFETY_CONFLICT_KINDS = [
  "DIET_CONFLICT",
  "ALLERGEN_CONFLICT",
  "HIGH_VALUE_LIKELY",
  "MISSING_CONTEXT_REFERENCE",
] as const;
export type IntentSafetyConflictKind = (typeof INTENT_SAFETY_CONFLICT_KINDS)[number];

// ── Phase 08 · Step 8.4: Multi-Turn Intelligence Constants (M4) ──────────────
export const MULTI_TURN_FOLLOW_UP_TYPES = [
  "NONE",
  "UPDATE_QUANTITY",
  "REMOVE_CATEGORY_OR_DISH",
  "REPLACE_DISH",
  "ADJUST_SPICE",
  "CHANGE_RESTAURANT",
  "REVALIDATE_BUDGET",
  "TRACK_ACTIVE_ORDER",
] as const;
export type MultiTurnFollowUpType = (typeof MULTI_TURN_FOLLOW_UP_TYPES)[number];

// ── Phase 08 · Step 8.5: Clarification Engine Constants (M4 / Evaluator Q2) ──
export const CLARIFICATION_TRIGGERS = [
  "NONE",
  "DIETARY_JAIN_VS_VEG_AMBIGUITY",
  "UNDERSPECIFIED_REQUEST",
  "MISSING_ORDER_ID",
  "MISSING_CART_REFERENCE",
  "RESTAURANT_SWITCH_CONFLICT",
  "DISH_SAFETY_ALTERNATIVE_CHOICE",
  "BUDGET_OVERRIDE_DECISION",
] as const;
export type ClarificationTrigger = (typeof CLARIFICATION_TRIGGERS)[number];

// ── Phase 08 · Step 8.6: Order Approval Workflow Constants (M4 + M5) ─────────
export const ORDER_APPROVAL_STATES = [
  "AWAITING_APPROVAL",
  "AWAITING_HIGH_VALUE_APPROVAL",
  "APPROVED_PLACED",
  "DECLINED_BY_USER",
  "EXPIRED_NEEDS_REFRESH",
  "BLOCKED_BY_POLICY",
] as const;
export type OrderApprovalState = (typeof ORDER_APPROVAL_STATES)[number];

export const ORDER_APPROVAL_REQUIRED_CHECKLIST = [
  "cartCompleted",
  "showsItems",
  "showsQuantities",
  "showsUnitPrices",
  "showsSubtotalAndTotal",
  "showsRestaurant",
  "showsEta",
  "showsDietaryInfo",
  "asksForApproval",
  "requiresExplicitApprovalAndValidConfirmation",
] as const;
export type OrderApprovalChecklistKey = (typeof ORDER_APPROVAL_REQUIRED_CHECKLIST)[number];

// ── Phase 08 · Step 8.7: User-Approved Preference Memory Constants (M4 + Bonus)
export const PREFERENCE_MEMORY_ALLOWED_CATEGORIES = [
  "cuisine",
  "dish",
  "restaurant",
  "spice_level",
] as const;
export type PreferenceMemoryAllowedCategory =
  (typeof PREFERENCE_MEMORY_ALLOWED_CATEGORIES)[number];

export const PREFERENCE_MEMORY_BLOCKED_SENSITIVE_CATEGORIES = [
  "health_condition",
  "medical_restriction",
  "allergen_inference",
  "diet_inference",
  "pregnancy_or_clinical",
] as const;
export type PreferenceMemoryBlockedCategory =
  (typeof PREFERENCE_MEMORY_BLOCKED_SENSITIVE_CATEGORIES)[number];

// ── Phase 10 · Step 10.1: Live Order Tracking SSE Constants (Bonus High) ─────
export const ORDER_STREAM_EVENT_TYPES = [
  "connected",
  "order-snapshot",
  "order-status",
  "heartbeat",
  "error",
] as const;
export type OrderStreamEventType = (typeof ORDER_STREAM_EVENT_TYPES)[number];

export const ORDER_TRACKING_SURFACES = [
  "active_order_page",
  "genie_chat",
  "order_history",
  "notification_interface",
] as const;
export type OrderTrackingSurface = (typeof ORDER_TRACKING_SURFACES)[number];

// ── Phase 10 · Step 10.2: Usual Order Preference Memory Constants (Bonus High)
export const USUAL_ORDER_ITEM_STATUSES = [
  "ELIGIBLE",
  "PRICE_CHANGED",
  "UNAVAILABLE",
  "BLOCKED_BY_SAFETY_POLICY",
] as const;
export type UsualOrderItemStatus = (typeof USUAL_ORDER_ITEM_STATUSES)[number];

export const USUAL_ORDER_READINESS_STATUSES = [
  "READY",
  "PARTIALLY_AVAILABLE",
  "RESTAURANT_CLOSED",
  "BLOCKED_BY_SAFETY",
  "NO_HISTORY_FOUND",
] as const;
export type UsualOrderReadiness = (typeof USUAL_ORDER_READINESS_STATUSES)[number];

// ── Phase 10 · Step 10.3: Hinglish & Multilingual Intent Constants ───────────
export const SUPPORTED_INPUT_LANGUAGES = ["en", "hi", "hinglish"] as const;
export type DetectedLanguage = (typeof SUPPORTED_INPUT_LANGUAGES)[number];

// ── Phase 10 · Step 10.4: Voice Ordering (STT / TTS) Constants ───────────────
export const VOICE_LOCALES = ["en-IN", "hi-IN", "en-US"] as const;
export type VoiceLocale = (typeof VOICE_LOCALES)[number];

export const VOICE_TURN_STATES = [
  "IDLE",
  "LISTENING",
  "PROCESSING",
  "SPEAKING",
  "UNSUPPORTED",
  "ERROR",
] as const;
export type VoiceTurnState = (typeof VOICE_TURN_STATES)[number];

export const VOICE_MIN_TRANSCRIPT_CONFIDENCE = 0.35;

// ── Phase 10 · Step 10.5: Group Ordering Constants ───────────────────────────
export const GROUP_ORDER_STATUSES = [
  "OPEN",
  "LOCKED_FOR_CONFIRMATION",
  "PLACED",
  "CANCELLED",
  "EXPIRED",
] as const;
export type GroupOrderStatus = (typeof GROUP_ORDER_STATUSES)[number];

export const GROUP_PARTICIPANT_ROLES = ["HOST", "PARTICIPANT"] as const;
export type GroupParticipantRole = (typeof GROUP_PARTICIPANT_ROLES)[number];

export const DEFAULT_GROUP_MAX_PARTICIPANTS = 12;
export const DEFAULT_GROUP_INVITE_TTL_MINUTES = 120;
