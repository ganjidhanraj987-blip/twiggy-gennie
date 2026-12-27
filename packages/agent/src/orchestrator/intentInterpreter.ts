import { normalizeMultilingualFoodQuery } from "./multilingualNormalizer";
import {
  type GenieChatMessageInput,
  type GenieDecisionMode,
  type GenieIntentInterpretation,
  type GenieIntentType,
} from "@twiggy/contracts";

const ORDER_ID_RE = /\b(ord_[a-z0-9_-]+|c[a-z0-9]{20,})\b/i;

const EXPLICIT_APPROVAL_RE =
  /^(?:yes\b|yep\b|yeah\b|confirm\b|go ahead\b|place(?:\s+the)?\s+order\b|approve\b|proceed\b|haan\b|kar\s+do\b|order\s+kar\s+do\b)/i;

const EXPLICIT_HIGH_VALUE_RE =
  /(?:confirm\s+(?:high[-\s]?value|above|over|₹|rs\.?)|yes[,\s]+(?:i\s+)?confirm|proceed\s+with\s+(?:the\s+)?(?:₹|rs\.?|\d{4})|approved\s+for\s+office|go\s+ahead\s+and\s+place)/i;

const VAGUE_REQUEST_RE =
  /^(?:something\s+(?:nice|good|tasty|yummy)|surprise\s+me|anything|kuch\s+(?:bhi|accha)|order\s+food|i(?:'m|\s+am)\s+hungry|food\s+please|feed\s+me)\.?$/i;

/**
 * Component 1 — Intent Interpreter (Step 8.2 + Step 8.3 zero-context anaphora upgrade).
 * Understands the user's natural-language request in context of prior turns and
 * determines whether Genie should ask 1 clarification question or safely act.
 */
export function interpretUserIntent(params: {
  message: string;
  history?: readonly GenieChatMessageInput[];
  pendingConfirmationId?: string;
  pendingRequiresHighValueConfirm?: boolean;
  activeOrderId?: string;
  hasActiveCartItem?: boolean;
  lastRecommendedDishId?: string;
  profileDiet?: "veg" | "jain" | "eggetarian" | "nonveg";
}): GenieIntentInterpretation {
  const normalized = normalizeMultilingualFoodQuery(params.message).normalizedText;
  const trimmed = normalized.trim();
  const lower = trimmed.toLowerCase();
  const idMatch = trimmed.match(ORDER_ID_RE);
  const targetOrderId = idMatch?.[1] ?? params.activeOrderId ?? null;

  // 1. Track order
  if (
    /\b(track|status|where\s+is\s+my\s+order|order\s+status|kahan\s+pahuncha)\b/i.test(lower)
  ) {
    return {
      intent: "track_order",
      confidence: 0.96,
      decisionMode: targetOrderId ? "ACT_WITH_TOOLS" : "ASK_CLARIFICATION",
      explicitApprovalDetected: false,
      explicitHighValueApprovalDetected: false,
      ambiguityReason: targetOrderId ? null : "MISSING_ORDER_ID",
      clarificationQuestion: targetOrderId
        ? null
        : "Which order ID would you like me to track?",
      targetOrderId,
      cartMutationKind: "none",
    };
  }

  // 2. Cancel order
  if (/\b(cancel(?:\s+my)?\s+order|cancel\s+it|abort\s+order)\b/i.test(lower)) {
    return {
      intent: "cancel_order",
      confidence: 0.96,
      decisionMode: targetOrderId ? "ACT_WITH_TOOLS" : "ASK_CLARIFICATION",
      explicitApprovalDetected: false,
      explicitHighValueApprovalDetected: false,
      ambiguityReason: targetOrderId ? null : "MISSING_ORDER_ID",
      clarificationQuestion: targetOrderId
        ? null
        : "Please share the order ID you would like to cancel.",
      targetOrderId,
      cartMutationKind: "none",
    };
  }

  // 3. Explicit order confirmation when a backend confirmationId is pending
  const explicitApproval = EXPLICIT_APPROVAL_RE.test(trimmed);
  const explicitHighValue =
    EXPLICIT_HIGH_VALUE_RE.test(trimmed) ||
    (Boolean(params.pendingRequiresHighValueConfirm) &&
      explicitApproval &&
      /\b(2,?000|high[-\s]?value)\b/i.test(trimmed));

  if (
    params.pendingConfirmationId &&
    /^(?:no\b|nope\b|nah\b|nahi\b|don'?t\s+(?:place|order|confirm)\b|do\s+not\s+(?:place|order|confirm)\b|wait\b|hold\s+on\b)/i.test(
      trimmed,
    )
  ) {
    return {
      intent: "confirm_order",
      confidence: 0.96,
      decisionMode: "DIRECT_RESPONSE",
      explicitApprovalDetected: false,
      explicitHighValueApprovalDetected: false,
      ambiguityReason: null,
      clarificationQuestion: null,
      targetOrderId,
      cartMutationKind: "none",
    };
  }

  if (params.pendingConfirmationId && explicitApproval) {
    const decisionMode: GenieDecisionMode =
      params.pendingRequiresHighValueConfirm && !explicitHighValue
        ? "REQUIRE_HIGH_VALUE_APPROVAL"
        : "ACT_WITH_TOOLS";
    return {
      intent: "confirm_order",
      confidence: 0.95,
      decisionMode,
      explicitApprovalDetected: true,
      explicitHighValueApprovalDetected: explicitHighValue,
      ambiguityReason:
        decisionMode === "REQUIRE_HIGH_VALUE_APPROVAL"
          ? "HIGH_VALUE_RENEWED_APPROVAL_NEEDED"
          : null,
      clarificationQuestion:
        decisionMode === "REQUIRE_HIGH_VALUE_APPROVAL"
          ? "This order exceeds ₹2,000. Please explicitly confirm that you approve placing this high-value order."
          : null,
      targetOrderId,
      cartMutationKind: "none",
    };
  }

  // 4. Preview / checkout request
  if (
    /\b(checkout|preview(?:\s+my)?\s+order|ready\s+to\s+order|show\s+bill|place\s+(?:my|the)\s+order)\b/i.test(
      lower,
    )
  ) {
    return {
      intent: "preview_order",
      confidence: 0.93,
      decisionMode: "REQUIRE_EXPLICIT_APPROVAL",
      explicitApprovalDetected: false,
      explicitHighValueApprovalDetected: false,
      ambiguityReason: null,
      clarificationQuestion: null,
      targetOrderId,
      cartMutationKind: "none",
    };
  }

  // 5. View cart
  if (/\b(view\s+cart|show\s+(?:my\s+)?cart|what(?:'s|\s+is)\s+in\s+my\s+cart)\b/i.test(lower)) {
    return {
      intent: "view_cart",
      confidence: 0.95,
      decisionMode: "ACT_WITH_TOOLS",
      explicitApprovalDetected: false,
      explicitHighValueApprovalDetected: false,
      ambiguityReason: null,
      clarificationQuestion: null,
      targetOrderId,
      cartMutationKind: "none",
    };
  }

  // 6. Multi-turn cart modifications ("make it two", "remove the starter", "replace paneer", "add ...")
  const hasPriorContext =
    Boolean(params.hasActiveCartItem) ||
    Boolean(params.lastRecommendedDishId) ||
    (params.history?.length ?? 0) > 0;

  if (/\b(make\s+it|change\s+quantity|set\s+quantity|increase|double\s+it|do\s+kar\s+do)\b/i.test(lower)) {
    if (!hasPriorContext) {
      return {
        intent: "clarify",
        confidence: 0.91,
        decisionMode: "ASK_CLARIFICATION",
        explicitApprovalDetected: false,
        explicitHighValueApprovalDetected: false,
        ambiguityReason: "MISSING_CONTEXT_FOR_QUANTITY_UPDATE",
        clarificationQuestion:
          "Your cart is currently empty — which dish would you like to order two of?",
        targetOrderId,
        cartMutationKind: "set_quantity",
      };
    }
    return {
      intent: "modify_cart",
      confidence: 0.92,
      decisionMode: "ACT_WITH_TOOLS",
      explicitApprovalDetected: false,
      explicitHighValueApprovalDetected: false,
      ambiguityReason: null,
      clarificationQuestion: null,
      targetOrderId,
      cartMutationKind: "set_quantity",
    };
  }
  if (/\b(remove|delete|drop|take\s+off|hata\s+do)\b/i.test(lower)) {
    return {
      intent: "modify_cart",
      confidence: 0.92,
      decisionMode: "ACT_WITH_TOOLS",
      explicitApprovalDetected: false,
      explicitHighValueApprovalDetected: false,
      ambiguityReason: null,
      clarificationQuestion: null,
      targetOrderId,
      cartMutationKind: "remove",
    };
  }
  if (/\b(replace|swap|switch\s+out|instead\s+of)\b/i.test(lower)) {
    return {
      intent: "modify_cart",
      confidence: 0.9,
      decisionMode: "ACT_WITH_TOOLS",
      explicitApprovalDetected: false,
      explicitHighValueApprovalDetected: false,
      ambiguityReason: null,
      clarificationQuestion: null,
      targetOrderId,
      cartMutationKind: "replace",
    };
  }
  if (/\b(add\s+to\s+cart|add\s+\d+|add\s+[a-z])\b/i.test(lower)) {
    return {
      intent: "modify_cart",
      confidence: 0.9,
      decisionMode: "ACT_WITH_TOOLS",
      explicitApprovalDetected: false,
      explicitHighValueApprovalDetected: false,
      ambiguityReason: null,
      clarificationQuestion: null,
      targetOrderId,
      cartMutationKind: "add",
    };
  }

  // 7. Vague / underspecified intent -> Ask exactly ONE clarification question
  if (VAGUE_REQUEST_RE.test(trimmed)) {
    const question =
      params.profileDiet === "veg"
        ? "Would you prefer a regular vegetarian meal or a strict Jain meal, and what cuisine or budget are you in the mood for?"
        : "What cuisine or dish are you craving today, and do you have a budget or delivery time limit in mind?";
    return {
      intent: "clarify",
      confidence: 0.88,
      decisionMode: "ASK_CLARIFICATION",
      explicitApprovalDetected: false,
      explicitHighValueApprovalDetected: false,
      ambiguityReason: "UNDERSPECIFIED_FOOD_REQUEST",
      clarificationQuestion: question,
      targetOrderId,
      cartMutationKind: "none",
    };
  }

  // 8. Greeting / capability help
  if (/^(?:hi|hello|hey|namaste|help|what\s+can\s+you\s+do)[!?.]*$/i.test(trimmed)) {
    return {
      intent: "help",
      confidence: 0.95,
      decisionMode: "DIRECT_RESPONSE",
      explicitApprovalDetected: false,
      explicitHighValueApprovalDetected: false,
      ambiguityReason: null,
      clarificationQuestion: null,
      targetOrderId,
      cartMutationKind: "none",
    };
  }

  // 9. Discovery vs Order intent
  const isPureDiscover =
    /\b(show|list|find|search|browse|suggest|recommend|best|top|another\s+restaurant)\b/i.test(
      lower,
    );
  const intent: GenieIntentType = isPureDiscover ? "discover" : "order";

  return {
    intent,
    confidence: 0.86,
    decisionMode: "ACT_WITH_TOOLS",
    explicitApprovalDetected: false,
    explicitHighValueApprovalDetected: false,
    ambiguityReason: null,
    clarificationQuestion: null,
    targetOrderId,
    cartMutationKind: intent === "order" ? "add" : "none",
  };
}
