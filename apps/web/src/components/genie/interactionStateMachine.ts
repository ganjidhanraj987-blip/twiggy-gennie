import type { CartView, OrderPreviewView, OrderView } from "@twiggy/contracts";
import type { WorkspaceChatItem } from "./types";

/**
 * Chat 3 — All 12 Explicit Genie Interaction States from TWIGGY GENIE Blueprint:
 * WELCOME -> UNDERSTANDING_REQUEST -> EXTRACTING_CONSTRAINTS -> CLARIFICATION_REQUIRED
 * -> SEARCHING -> RECOMMENDATIONS_READY -> CART_UPDATING -> POLICY_VALIDATION
 * -> ORDER_PREVIEW -> AWAITING_USER_APPROVAL -> ORDER_PLACED -> TRACKING
 */
export const GENIE_INTERACTION_STATES = [
  "WELCOME",
  "UNDERSTANDING_REQUEST",
  "EXTRACTING_CONSTRAINTS",
  "CLARIFICATION_REQUIRED",
  "SEARCHING",
  "RECOMMENDATIONS_READY",
  "CART_UPDATING",
  "POLICY_VALIDATION",
  "ORDER_PREVIEW",
  "AWAITING_USER_APPROVAL",
  "ORDER_PLACED",
  "TRACKING",
] as const;

export type GenieInteractionState = (typeof GENIE_INTERACTION_STATES)[number];

export interface GenieInteractionStateMeta {
  state: GenieInteractionState;
  stepNumber: number;
  label: string;
  description: string;
  tone: "neutral" | "active" | "warning" | "success";
}

export const GENIE_STATE_METADATA: Readonly<
  Record<GenieInteractionState, GenieInteractionStateMeta>
> = {
  WELCOME: {
    state: "WELCOME",
    stepNumber: 1,
    label: "Welcome",
    description: "Ready for English, Hinglish, voice, or contextual meal requests.",
    tone: "neutral",
  },
  UNDERSTANDING_REQUEST: {
    state: "UNDERSTANDING_REQUEST",
    stepNumber: 2,
    label: "Understanding Request",
    description: "Interpreting intent, multi-turn references, and culinary preferences.",
    tone: "active",
  },
  EXTRACTING_CONSTRAINTS: {
    state: "EXTRACTING_CONSTRAINTS",
    stepNumber: 3,
    label: "Extracting Constraints",
    description: "Merging diet, allergens, budget, spice, and ETA monotonically.",
    tone: "active",
  },
  CLARIFICATION_REQUIRED: {
    state: "CLARIFICATION_REQUIRED",
    stepNumber: 4,
    label: "Clarification Required",
    description: "Asking 1 focused question before mutating cart or placing an order.",
    tone: "warning",
  },
  SEARCHING: {
    state: "SEARCHING",
    stepNumber: 5,
    label: "Searching Kitchens",
    description: "Querying 120 kitchens & 3,000 dishes with Haversine ETA.",
    tone: "active",
  },
  RECOMMENDATIONS_READY: {
    state: "RECOMMENDATIONS_READY",
    stepNumber: 6,
    label: "Recommendations Ready",
    description: "Ranked, policy-safe dish proposals ready for 1-click cart add.",
    tone: "success",
  },
  CART_UPDATING: {
    state: "CART_UPDATING",
    stepNumber: 7,
    label: "Updating Cart",
    description: "Syncing item quantities and server-computed INR totals.",
    tone: "active",
  },
  POLICY_VALIDATION: {
    state: "POLICY_VALIDATION",
    stepNumber: 8,
    label: "Policy Validation",
    description: "Backend PolicyEngine enforcing dietary, allergen & budget rules.",
    tone: "warning",
  },
  ORDER_PREVIEW: {
    state: "ORDER_PREVIEW",
    stepNumber: 9,
    label: "Order Preview Ready",
    description: "Server-verified itemized preview minted with 300s confirmation ID.",
    tone: "active",
  },
  AWAITING_USER_APPROVAL: {
    state: "AWAITING_USER_APPROVAL",
    stepNumber: 10,
    label: "Awaiting Explicit Approval",
    description: "Waiting for explicit user confirmation before placing order.",
    tone: "warning",
  },
  ORDER_PLACED: {
    state: "ORDER_PLACED",
    stepNumber: 11,
    label: "Order Placed",
    description: "Order atomically created with immutable price snapshots.",
    tone: "success",
  },
  TRACKING: {
    state: "TRACKING",
    stepNumber: 12,
    label: "Live Tracking",
    description: "Streaming deterministic kitchen & delivery updates via SSE.",
    tone: "success",
  },
};

export function resolveGenieInteractionState(params: {
  messages: readonly WorkspaceChatItem[];
  sending: boolean;
  addingDishId: string | null;
  previewLoading: boolean;
  placingOrder: boolean;
  cart: CartView | null;
  activePreview: OrderPreviewView | null;
  recentOrders: readonly OrderView[];
}): GenieInteractionStateMeta {
  const {
    messages,
    sending,
    addingDishId,
    previewLoading,
    placingOrder,
    activePreview,
    recentOrders,
  } = params;

  if (addingDishId) return GENIE_STATE_METADATA.CART_UPDATING;
  if (previewLoading) return GENIE_STATE_METADATA.ORDER_PREVIEW;
  if (placingOrder) return GENIE_STATE_METADATA.POLICY_VALIDATION;

  const latestAssistant = [...messages].reverse().find((m) => m.role === "assistant");

  if (sending) {
    if (latestAssistant?.streaming && (latestAssistant.traces?.length ?? 0) > 0) {
      return GENIE_STATE_METADATA.SEARCHING;
    }
    if (messages.length > 2) {
      return GENIE_STATE_METADATA.EXTRACTING_CONSTRAINTS;
    }
    return GENIE_STATE_METADATA.UNDERSTANDING_REQUEST;
  }

  if (latestAssistant?.placedOrder) {
    const st = latestAssistant.placedOrder.status;
    if (st === "PLACED") return GENIE_STATE_METADATA.ORDER_PLACED;
    return GENIE_STATE_METADATA.TRACKING;
  }

  if (latestAssistant?.approvalPacket || activePreview) {
    return GENIE_STATE_METADATA.AWAITING_USER_APPROVAL;
  }

  if (latestAssistant?.clarificationDecision?.shouldAsk) {
    return GENIE_STATE_METADATA.CLARIFICATION_REQUIRED;
  }

  if ((latestAssistant?.safetyConflicts?.length ?? 0) > 0) {
    return GENIE_STATE_METADATA.POLICY_VALIDATION;
  }

  if ((latestAssistant?.recommendations?.length ?? 0) > 0) {
    return GENIE_STATE_METADATA.RECOMMENDATIONS_READY;
  }

  const hasActiveOrder = recentOrders.some(
    (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED",
  );
  if (hasActiveOrder && messages.length <= 1) {
    return GENIE_STATE_METADATA.TRACKING;
  }

  return GENIE_STATE_METADATA.WELCOME;
}
