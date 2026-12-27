import type { McpToolDefinitionMeta } from "./types";

/**
 * Step 7.2 — Authoritative metadata & MCP 2025-03-26 behavioral annotations for all 8 tools.
 */
export const MCP_EIGHT_TOOL_DEFINITIONS: readonly McpToolDefinitionMeta[] = [
  {
    name: "search_restaurants",
    title: "Search Restaurants",
    order: 1,
    category: "Discovery",
    description:
      "Discover restaurants using city, cuisine, budget, rating, diet, allergen, spice, open-status & deterministic ETA filters.",
    untrustedCatalogOutput: true,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    policyGuardrails: [
      "Monotonic anti-relaxation diet filter (jain > veg > eggetarian > nonveg)",
      "Additive union allergen filter (profile ∪ excludeAllergens)",
      "Prompt-injection sanitization + _security UNTRUSTED_CATALOG_DATA framing",
      "Deterministic Haversine ETA parity with REST /api/restaurants",
    ],
    possibleErrorCodes: ["VALIDATION_ERROR", "UNAUTHORIZED"],
  },
  {
    name: "get_menu",
    title: "Get Restaurant Menu",
    order: 2,
    category: "Discovery",
    description:
      "Retrieve category-organized restaurant menu with dishes, prices, dietary badges, honest allergen notices, spice levels, prep times & per-user policy eligibility.",
    untrustedCatalogOutput: true,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    policyGuardrails: [
      "Per-dish PolicyEngine eligibility flags (isEligibleForUser, policyBlockCode)",
      "Honest empty-allergen notice (never claims allergen-free)",
      "Dish name & restaurant description prompt-injection sanitization + _security framing",
    ],
    possibleErrorCodes: ["VALIDATION_ERROR", "UNAUTHORIZED", "NOT_FOUND"],
  },
  {
    name: "add_to_cart",
    title: "Add or Update Cart Item",
    order: 3,
    category: "Cart",
    description:
      "Add, increment, set quantity, or remove (quantity=0) a dish in the authenticated user's cart after centralized backend PolicyEngine validation.",
    untrustedCatalogOutput: false,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    policyGuardrails: [
      "Backend assertDishAllowedForUser() blocks diet, allergen, missing-allergen, closed-restaurant & unavailable-dish traps",
      "Single-restaurant cart enforcement (409 DIFFERENT_RESTAURANT_CONFLICT unless replaceCartOnRestaurantMismatch=true)",
      "quantity=0 removes dish cleanly via removeCartItemByDishId() inside Serializable TX",
      "Automatically invalidates stale OrderConfirmation records on any cart edit",
    ],
    possibleErrorCodes: [
      "VALIDATION_ERROR",
      "UNAUTHORIZED",
      "NOT_FOUND",
      "DIET_VIOLATION",
      "ALLERGEN_CONFLICT",
      "POLICY_ALLERGEN_DATA_MISSING",
      "RESTAURANT_CLOSED",
      "DISH_UNAVAILABLE",
      "DIFFERENT_RESTAURANT_CONFLICT",
    ],
  },
  {
    name: "view_cart",
    title: "View Active Cart",
    order: 4,
    category: "Cart",
    description:
      "Retrieve the authenticated user's active cart, line items, server-calculated subtotal/delivery/GST totals, Haversine ETA, cartHash & policy validation issues.",
    untrustedCatalogOutput: false,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    policyGuardrails: [
      "Strict per-user ownership isolation (authUser.userId only)",
      "Optional requestedBudget & requestedAllergens live validation via validateCartForCheckout()",
      "Server-calculated totals & requiresHighValueConfirm (>₹2,000) flag",
    ],
    possibleErrorCodes: ["VALIDATION_ERROR", "UNAUTHORIZED"],
  },
  {
    name: "preview_order",
    title: "Preview Order & Issue Confirmation ID",
    order: 5,
    category: "Checkout",
    description:
      "Revalidate the authenticated user's live cart via PolicyEngine and mint an expiring (300s), single-use, user-bound confirmationId.",
    untrustedCatalogOutput: false,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    policyGuardrails: [
      "Full PolicyEngine revalidation (diet, allergens, restaurant open, dish availability)",
      "Strict requestedBudget enforcement (422 POLICY_BUDGET_EXCEEDED unless budgetOverrideConfirmed=true)",
      "Flags requiresHighValueConfirm=true for totals strictly above ₹2,000",
      "Invalidates prior unused confirmations & binds confirmationId to (userId, cartVersion, SHA-256 cartHash, total)",
    ],
    possibleErrorCodes: [
      "VALIDATION_ERROR",
      "UNAUTHORIZED",
      "EMPTY_CART",
      "DIET_VIOLATION",
      "ALLERGEN_CONFLICT",
      "POLICY_ALLERGEN_DATA_MISSING",
      "POLICY_BUDGET_EXCEEDED",
      "RESTAURANT_CLOSED",
      "DISH_UNAVAILABLE",
    ],
  },
  {
    name: "place_order",
    title: "Place Order with Confirmation ID",
    order: 6,
    category: "Checkout",
    description:
      "Atomically place an order inside a Serializable transaction using a valid, unexpired, unused confirmationId issued by preview_order.",
    untrustedCatalogOutput: false,
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    },
    policyGuardrails: [
      "Backend confirmation verification (403 cross-user, 409 expired/reused/cart-modified)",
      "Zero-TOCTOU live-DB pricing, SHA-256 timingSafeEqual cartHash & PolicyEngine revalidation inside Serializable TX",
      "Hard ₹2,000 threshold blocks placement (422 HIGH_VALUE_CONFIRMATION_REQUIRED) without renewed highValueConfirmed=true",
      "Atomic Order.confirmationId @unique single-use lock & immutable price/allergen OrderItem snapshots",
    ],
    possibleErrorCodes: [
      "VALIDATION_ERROR",
      "UNAUTHORIZED",
      "FORBIDDEN",
      "EMPTY_CART",
      "CONFIRMATION_INVALID_OR_EXPIRED",
      "CONFIRMATION_ALREADY_USED",
      "CART_MODIFIED_AFTER_PREVIEW",
      "HIGH_VALUE_CONFIRMATION_REQUIRED",
      "POLICY_BUDGET_EXCEEDED",
      "DIET_VIOLATION",
      "ALLERGEN_CONFLICT",
      "RESTAURANT_CLOSED",
      "DISH_UNAVAILABLE",
    ],
  },
  {
    name: "track_order",
    title: "Track Order Status & Lifecycle History",
    order: 7,
    category: "Orders",
    description:
      "Retrieve an authenticated user's order status, price snapshots, persistent lifecycle event history & deterministic next-stage schedule.",
    untrustedCatalogOutput: false,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    policyGuardrails: [
      "Strict owner-only access (403 FORBIDDEN on cross-user orderId)",
      "Deterministic multi-hop catch-up persistence across PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED",
      "Optional lifecycle schedule projection (progressPercent, nextStatus, secondsUntilNextTransition)",
    ],
    possibleErrorCodes: ["VALIDATION_ERROR", "UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND"],
  },
  {
    name: "cancel_order",
    title: "Cancel Eligible Order",
    order: 8,
    category: "Orders",
    description:
      "Cancel an eligible order belonging to the authenticated user strictly while in PLACED or ACCEPTED lifecycle states.",
    untrustedCatalogOutput: false,
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    },
    policyGuardrails: [
      "Strict owner-only authorization (403 FORBIDDEN on cross-user cancel attempt)",
      "Live deterministic lifecycle sync before cancellation check",
      "Blocks cancellation once PREPARING, OUT_FOR_DELIVERY, DELIVERED, or already CANCELLED (409 CANCELLATION_WINDOW_EXPIRED)",
    ],
    possibleErrorCodes: [
      "VALIDATION_ERROR",
      "UNAUTHORIZED",
      "FORBIDDEN",
      "NOT_FOUND",
      "CANCELLATION_WINDOW_EXPIRED",
    ],
  },
] as const;

export const MCP_TOOL_DEFINITION_MAP = Object.fromEntries(
  MCP_EIGHT_TOOL_DEFINITIONS.map((def) => [def.name, def]),
) as Record<McpToolDefinitionMeta["name"], McpToolDefinitionMeta>;
