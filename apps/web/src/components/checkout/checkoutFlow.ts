import {
  HIGH_VALUE_ORDER_THRESHOLD_INR,
  type CartView,
  type OrderPreviewView,
  type OrderView,
} from "@twiggy/contracts";

export const CHECKOUT_STAGES = [
  "cart_review",
  "item_validation",
  "delivery_details",
  "price_summary",
  "confirmation_preview",
  "user_approval",
  "order_success",
] as const;

export type CheckoutStageId = (typeof CHECKOUT_STAGES)[number];

export interface CheckoutStageSpec {
  id: CheckoutStageId;
  order: number;
  label: string;
  shortLabel: string;
  description: string;
}

export const CHECKOUT_STAGE_SPECS: readonly CheckoutStageSpec[] = [
  {
    id: "cart_review",
    order: 1,
    label: "Cart Review",
    shortLabel: "Cart",
    description: "Inspect selected items, quantities, restaurant & ETA",
  },
  {
    id: "item_validation",
    order: 2,
    label: "Item Validation",
    shortLabel: "Validate",
    description: "Run live backend PolicyEngine diet, allergen & availability checks",
  },
  {
    id: "delivery_details",
    order: 3,
    label: "Delivery Details",
    shortLabel: "Delivery",
    description: "Select verified delivery address matching restaurant city",
  },
  {
    id: "price_summary",
    order: 4,
    label: "Price Summary",
    shortLabel: "Pricing",
    description: "Verify server-calculated subtotal, delivery fee, GST & budget fit",
  },
  {
    id: "confirmation_preview",
    order: 5,
    label: "Confirmation Preview",
    shortLabel: "Preview",
    description: "Mint backend single-use confirmationId & SHA-256 cartHash",
  },
  {
    id: "user_approval",
    order: 6,
    label: "User Approval",
    shortLabel: "Approve",
    description: "Explicit confirmation (+ renewed >₹2,000 attestation when required)",
  },
  {
    id: "order_success",
    order: 7,
    label: "Order Success",
    shortLabel: "Placed",
    description: "Immutable order record created with live 5-stage tracking",
  },
] as const;

export interface CheckoutPreviewAuthenticityResult {
  authentic: boolean;
  expired: boolean;
  cartVersionMatches: boolean;
  requiresHighValueApproval: boolean;
  reasons: string[];
}

/**
 * Step 9.6 — Verifies that the confirmation UI is displaying an actual, unexpired,
 * server-generated `OrderPreviewView` bound to the current cart version & SHA-256 cartHash
 * (never a client-calculated approximation).
 */
export function verifyServerOrderPreview(params: {
  preview: OrderPreviewView | null;
  cart: CartView | null;
  nowMs?: number;
}): CheckoutPreviewAuthenticityResult {
  const { preview, cart } = params;
  const now = params.nowMs ?? Date.now();
  const reasons: string[] = [];

  if (!preview) {
    return {
      authentic: false,
      expired: false,
      cartVersionMatches: false,
      requiresHighValueApproval: false,
      reasons: ["No server-generated order preview has been minted yet."],
    };
  }

  if (!preview.confirmationId || preview.confirmationId.trim().length < 6) {
    reasons.push("Missing server-issued confirmationId.");
  }

  if (!preview.cartHash || preview.cartHash.trim().length < 32) {
    reasons.push("Missing SHA-256 cartHash fingerprint.");
  }

  const expiresMs = new Date(preview.expiresAt).getTime();
  const expired = !Number.isFinite(expiresMs) || expiresMs <= now;
  if (expired) {
    reasons.push("Server confirmation token has expired — refresh preview.");
  }

  const cartVersionMatches =
    !cart ||
    (preview.cartVersion === cart.version && preview.cartHash === cart.cartHash);
  if (!cartVersionMatches) {
    reasons.push(
      "Cart was modified after preview generation — refresh preview to lock new cartHash.",
    );
  }

  const requiresHighValueApproval =
    preview.requiresHighValueConfirm ||
    preview.pricing.total > HIGH_VALUE_ORDER_THRESHOLD_INR;

  return {
    authentic: reasons.length === 0,
    expired,
    cartVersionMatches,
    requiresHighValueApproval,
    reasons,
  };
}

/**
 * Derives the active stage of the 7-step checkout flow from live server state.
 */
export function resolveActiveCheckoutStage(params: {
  cart: CartView | null;
  selectedAddressId: string | null;
  preview: OrderPreviewView | null;
  placedOrder: OrderView | null;
  awaitingApproval?: boolean;
}): CheckoutStageId {
  if (params.placedOrder) return "order_success";
  if (!params.cart || params.cart.items.length === 0) return "cart_review";

  const hasBlocking = params.cart.issues.some((i) => i.severity === "BLOCKING");
  if (hasBlocking || !params.cart.isValidForCheckout) return "item_validation";

  if (!params.selectedAddressId) return "delivery_details";
  if (!params.preview) return "price_summary";

  return params.awaitingApproval ? "user_approval" : "confirmation_preview";
}
