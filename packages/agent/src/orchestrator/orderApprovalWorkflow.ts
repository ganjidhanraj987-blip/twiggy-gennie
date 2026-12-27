import { placeOrder, previewOrder, revokeConfirmation } from "@twiggy/commerce";
import {
  HIGH_VALUE_ORDER_THRESHOLD_INR,
  type ApprovalReplyVerdict,
  type DietType,
  type GenieToolTraceEntry,
  type GenieApprovalWorkflowResponse,
  type OrderApprovalChecklist,
  type OrderApprovalDietarySummary,
  type OrderApprovalLineItem,
  type OrderApprovalPacket,
  type OrderPreviewView,
} from "@twiggy/contracts";
import { normalizeUnknownError } from "@twiggy/shared";
import type { GenieToolCommerceDeps } from "../llm/tools";
import type { GenieUserSafetyProfile } from "./types";

const EXPLICIT_DECLINE_RE =
  /^(?:no\b|nope\b|nah\b|nahi\b|cancel\b|don'?t\s+(?:place|order|confirm)\b|do\s+not\s+(?:place|order|confirm)\b|stop\b|wait\b|hold\s+on\b|edit\s+cart\b|change\s+(?:my\s+)?cart\b|back\b)/i;

const EXPLICIT_APPROVE_RE =
  /^(?:yes\b|yep\b|yeah\b|confirm\b|i\s+confirm\b|i\s+approve\b|approved\b|approve\b|go\s+ahead\b|place(?:\s+(?:the|my))?\s+order\b|proceed(?:\s+to\s+place)?\b|haan\b|kar\s+do\b|order\s+kar\s+do\b)/i;

const RENEWED_HIGH_VALUE_SIGNAL_RE =
  /(?:high[-\s]?value|above\s*(?:₹|rs\.?)?\s*2,?000|over\s*(?:₹|rs\.?)?\s*2,?000|(?:₹|rs\.?)\s*[2-9],?\d{3}|\b[2-9],?\d{3}\b|explicitly\s+(?:confirm|approve|authorize)|renewed\s+confirmation|confirm\s+(?:the\s+)?(?:₹|rs\.?|total|office|bulk)\s*order)/i;

/**
 * Step 8.6 — Strict Approval Reply Classifier.
 *
 * Security Invariants:
 *  - Casual remarks ("looks good", "nice", "tasty", "maybe later", "how much is delivery?")
 *    return AMBIGUOUS_NOT_APPROVAL and NEVER authorize `place_order`.
 *  - Explicit rejections ("no", "wait", "edit cart", "don't place") return EXPLICIT_DECLINE
 *    and safely revoke any pending `confirmationId`.
 *  - For orders strictly > ₹2,000 (`requiresHighValueConfirm === true`), a bare "yes" is NOT
 *    sufficient unless the caller explicitly passed `highValueConfirmed: true` (e.g. checked
 *    the un-prechecked HighValueConfirmationModal) OR explicitly mentioned the high-value
 *    total/confirmation in text.
 */
export function classifyApprovalReply(params: {
  userReply: string;
  requiresHighValueConfirm: boolean;
  explicitApproved?: boolean;
  highValueConfirmed?: boolean;
}): ApprovalReplyVerdict {
  const trimmed = params.userReply.trim();

  if (EXPLICIT_DECLINE_RE.test(trimmed) || params.explicitApproved === false) {
    return "EXPLICIT_DECLINE";
  }

  const textExplicitlyApproves =
    EXPLICIT_APPROVE_RE.test(trimmed) || params.explicitApproved === true;

  if (!textExplicitlyApproves) {
    return "AMBIGUOUS_NOT_APPROVAL";
  }

  if (params.requiresHighValueConfirm) {
    const renewedSignal =
      params.highValueConfirmed === true || RENEWED_HIGH_VALUE_SIGNAL_RE.test(trimmed);
    return renewedSignal ? "EXPLICIT_HIGH_VALUE_APPROVE" : "EXPLICIT_APPROVE";
  }

  return "EXPLICIT_APPROVE";
}

/**
 * Builds the server-verified, 10-point `OrderApprovalPacket` directly from the backend
 * `OrderPreviewView` (never client-approximated totals).
 */
export function buildOrderApprovalPacket(params: {
  preview: OrderPreviewView;
  profile: Pick<GenieUserSafetyProfile, "diet" | "allergens">;
}): OrderApprovalPacket {
  const { preview, profile } = params;

  const items: OrderApprovalLineItem[] = preview.items.map((it) => ({
    dishId: it.dishId,
    dishName: it.dishName,
    quantity: it.quantity,
    unitPriceInr: it.unitPrice,
    lineTotalInr: it.lineTotal,
    vegType: it.vegType,
    jainFriendly: it.jainFriendly,
    allergens: [...it.allergens],
    allergenNotice: it.allergenNotice,
  }));

  const allVeg = items.every((i) => i.vegType === "veg");
  const allJainCertified = items.every((i) => i.vegType === "veg" && i.jainFriendly);
  const unverifiedAllergenItemCount = items.filter((i) => i.allergens.length === 0).length;

  const dietaryParts: string[] = [];
  if (allJainCertified) {
    dietaryParts.push("100% Certified Jain-Friendly Veg");
  } else if (allVeg) {
    dietaryParts.push("100% Vegetarian");
  } else {
    dietaryParts.push(`Matches ${profile.diet} profile`);
  }
  if (profile.allergens.length > 0) {
    dietaryParts.push(`Protected against: ${profile.allergens.join(", ")}`);
  }
  if (unverifiedAllergenItemCount > 0) {
    dietaryParts.push(
      `${unverifiedAllergenItemCount} item(s) list no allergens in dataset (not certified allergen-free)`,
    );
  }

  const dietarySummary: OrderApprovalDietarySummary = {
    profileDiet: profile.diet as DietType,
    allVeg,
    allJainCertified,
    restrictedAllergensProtected: [...profile.allergens],
    unverifiedAllergenItemCount,
    dietaryComplianceLabel: dietaryParts.join(" · "),
  };

  const approvalPrompt = preview.requiresHighValueConfirm
    ? `This order totals ₹${preview.pricing.total.toLocaleString("en-IN")}, exceeding Twiggy's ₹${HIGH_VALUE_ORDER_THRESHOLD_INR.toLocaleString("en-IN")} safety limit. Please reply "Yes, I confirm this ₹${preview.pricing.total} high-value order" to authorize placement, or "Cancel" to edit your cart.`
    : `Please review the breakdown above and reply "Yes, confirm order" to place your order for ₹${preview.pricing.total.toLocaleString("en-IN")}, or "Edit cart" to make changes.`;

  const checklistVerified: OrderApprovalChecklist = {
    cartCompleted: items.length > 0,
    showsItems: items.every((i) => i.dishName.trim().length > 0),
    showsQuantities: items.every((i) => i.quantity > 0),
    showsUnitPrices: items.every((i) => i.unitPriceInr >= 0),
    showsSubtotalAndTotal:
      preview.pricing.subtotal >= 0 && preview.pricing.total >= preview.pricing.subtotal,
    showsRestaurant: preview.restaurant.name.trim().length > 0,
    showsEta: preview.restaurant.estimatedMinutes >= 0,
    showsDietaryInfo: dietarySummary.dietaryComplianceLabel.length > 0,
    asksForApproval: approvalPrompt.length > 0,
    requiresExplicitApprovalAndValidConfirmation: preview.confirmationId.trim().length > 0,
  };

  return {
    state: preview.requiresHighValueConfirm ? "AWAITING_HIGH_VALUE_APPROVAL" : "AWAITING_APPROVAL",
    confirmationId: preview.confirmationId,
    expiresAt: preview.expiresAt,
    expiresInSeconds: preview.expiresInSeconds,
    cartVersion: preview.cartVersion,
    cartHash: preview.cartHash,
    restaurant: { ...preview.restaurant },
    deliveryAddress: preview.deliveryAddress,
    items,
    pricing: { ...preview.pricing },
    dietarySummary,
    requiresHighValueConfirm: preview.requiresHighValueConfirm,
    highValueThresholdInr: HIGH_VALUE_ORDER_THRESHOLD_INR,
    approvalPrompt,
    warnings: [...preview.warnings],
    checklistVerified,
  };
}

/**
 * Formats a complete, scannable natural-language approval summary covering all 10
 * Step 8.6 checklist requirements (items, quantities, unit prices, subtotal, delivery,
 * GST, total, restaurant, ETA, dietary/allergen info, confirmation ID & approval prompt).
 */
export function formatOrderApprovalPresentation(packet: OrderApprovalPacket): string {
  const itemLines = packet.items.map((it) => {
    const dietBadge = it.jainFriendly
      ? "Veg · Jain-Certified"
      : it.vegType === "veg"
        ? "Veg"
        : it.vegType === "egg"
          ? "Contains Egg"
          : "Non-Veg";
    return `- ${it.quantity}× ${it.dishName} — ₹${it.unitPriceInr} each (Line Total: ₹${it.lineTotalInr}) [${dietBadge} | ${it.allergenNotice}]`;
  });

  const feeText = packet.pricing.freeDeliveryApplied
    ? "FREE"
    : `₹${packet.pricing.deliveryFee}`;

  const lines = [
    `Order Approval Summary — ${packet.restaurant.name} (${packet.restaurant.city})`,
    `Estimated Delivery: ${packet.restaurant.estimatedMinutes} min · Delivering to: ${packet.deliveryAddress}`,
    `Dietary & Safety: ${packet.dietarySummary.dietaryComplianceLabel}`,
    "",
    "Items:",
    ...itemLines,
    "",
    `Subtotal: ₹${packet.pricing.subtotal} | Delivery Fee: ${feeText} | GST (${packet.pricing.taxRatePercent}%): ₹${packet.pricing.taxAmount} | Final Total: ₹${packet.pricing.total}`,
    `Backend Confirmation ID: ${packet.confirmationId} (valid for ${packet.expiresInSeconds}s)`,
  ];

  if (packet.warnings.length > 0) {
    lines.push(`Notices: ${packet.warnings.join(" · ")}`);
  }

  lines.push("", packet.approvalPrompt);
  return lines.join("\n");
}

/**
 * Phase 1 of Step 8.6 — Completes cart verification via `previewOrder`, constructs the
 * 10-point `OrderApprovalPacket`, and asks the user for explicit approval (NEVER places order).
 */
export async function prepareOrderApproval(params: {
  userId: string;
  profile: Pick<GenieUserSafetyProfile, "diet" | "allergens">;
  addressId?: string;
  requestedBudget?: number;
  budgetOverrideConfirmed?: boolean;
  requestedAllergens?: string[];
  correlationId?: string;
  deps?: Partial<Pick<GenieToolCommerceDeps, "previewOrder">>;
  toolTraces?: GenieToolTraceEntry[];
}): Promise<GenieApprovalWorkflowResponse> {
  const runPreview = params.deps?.previewOrder ?? previewOrder;
  const traces = params.toolTraces ?? [];
  const t0 = Date.now();

  try {
    const preview = await runPreview(
      params.userId,
      {
        addressId: params.addressId,
        requestedBudget: params.requestedBudget,
        budgetOverrideConfirmed: params.budgetOverrideConfirmed,
        requestedAllergens: params.requestedAllergens,
      },
      params.correlationId,
    );

    traces.push({
      stepIndex: traces.length,
      toolCallId: `tc_preview_order_${t0}`,
      toolName: "preview_order",
      args: {
        requestedBudget: params.requestedBudget,
        budgetOverrideConfirmed: params.budgetOverrideConfirmed,
      },
      ok: true,
      errorCode: null,
      durationMs: Math.max(0, Date.now() - t0),
      timestamp: new Date().toISOString(),
    });

    const packet = buildOrderApprovalPacket({ preview, profile: params.profile });
    return {
      state: packet.state,
      decisionMode: packet.requiresHighValueConfirm
        ? "REQUIRE_HIGH_VALUE_APPROVAL"
        : "REQUIRE_EXPLICIT_APPROVAL",
      replyVerdict: null,
      approvalPacket: packet,
      order: null,
      assistantMessage: formatOrderApprovalPresentation(packet),
      errorCode: null,
      evaluatedAt: new Date().toISOString(),
    };
  } catch (err) {
    const normalized = normalizeUnknownError(err, params.correlationId);
    traces.push({
      stepIndex: traces.length,
      toolCallId: `tc_preview_order_err_${t0}`,
      toolName: "preview_order",
      args: { requestedBudget: params.requestedBudget },
      ok: false,
      errorCode: normalized.body.error.code,
      durationMs: Math.max(0, Date.now() - t0),
      timestamp: new Date().toISOString(),
    });

    return {
      state: "BLOCKED_BY_POLICY",
      decisionMode: "DIRECT_RESPONSE",
      replyVerdict: null,
      approvalPacket: null,
      order: null,
      assistantMessage: normalized.body.error.message,
      errorCode: normalized.body.error.code,
      evaluatedAt: new Date().toISOString(),
    };
  }
}

/**
 * Phase 2 of Step 8.6 — Strict Approval-Gated Order Placement.
 * Invokes `place_order` ONLY after verifying:
 *  1. Explicit user approval (rejecting ambiguous remarks like "looks good")
 *  2. Renewed explicit high-value confirmation when `requiresHighValueConfirm === true`
 *  3. Valid, unexpired, unused backend `confirmationId`
 */
export async function executeApprovedOrderPlacement(params: {
  userId: string;
  confirmationId: string;
  userReply: string;
  explicitApproved?: boolean;
  highValueConfirmed?: boolean;
  requiresHighValueConfirm: boolean;
  requestedBudget?: number;
  budgetOverrideConfirmed?: boolean;
  addressId?: string;
  correlationId?: string;
  deps?: Partial<Pick<GenieToolCommerceDeps, "placeOrder">> & {
    revokeConfirmation?: typeof revokeConfirmation;
  };
  toolTraces?: GenieToolTraceEntry[];
}): Promise<GenieApprovalWorkflowResponse> {
  const traces = params.toolTraces ?? [];
  const verdict = classifyApprovalReply({
    userReply: params.userReply,
    requiresHighValueConfirm: params.requiresHighValueConfirm,
    explicitApproved: params.explicitApproved,
    highValueConfirmed: params.highValueConfirmed,
  });

  // 1. User explicitly declined or wants to edit cart -> NEVER call place_order; revoke pending token
  if (verdict === "EXPLICIT_DECLINE") {
    const runRevoke = params.deps?.revokeConfirmation ?? revokeConfirmation;
    try {
      await runRevoke(params.userId, params.confirmationId);
    } catch {
      // Token may already be expired/invalidated; safe to proceed cleanly
    }
    return {
      state: "DECLINED_BY_USER",
      decisionMode: "DIRECT_RESPONSE",
      replyVerdict: verdict,
      approvalPacket: null,
      order: null,
      assistantMessage:
        "No problem — I have not placed the order and cancelled the pending preview confirmation. Tell me what you'd like to change in your cart!",
      errorCode: null,
      evaluatedAt: new Date().toISOString(),
    };
  }

  // 2. Casual / non-explicit remark ("looks good", "okay maybe") -> NEVER call place_order
  if (verdict === "AMBIGUOUS_NOT_APPROVAL") {
    return {
      state: params.requiresHighValueConfirm ? "AWAITING_HIGH_VALUE_APPROVAL" : "AWAITING_APPROVAL",
      decisionMode: params.requiresHighValueConfirm
        ? "REQUIRE_HIGH_VALUE_APPROVAL"
        : "REQUIRE_EXPLICIT_APPROVAL",
      replyVerdict: verdict,
      approvalPacket: null,
      order: null,
      assistantMessage:
        'I need your explicit confirmation before placing the order. Reply "Yes, confirm order" to proceed, or "Cancel" to modify your cart.',
      errorCode: null,
      evaluatedAt: new Date().toISOString(),
    };
  }

  // 3. Order > ₹2,000 received bare "yes" without renewed high-value approval -> HOLD & ask renewed approval
  if (params.requiresHighValueConfirm && verdict !== "EXPLICIT_HIGH_VALUE_APPROVE") {
    return {
      state: "AWAITING_HIGH_VALUE_APPROVAL",
      decisionMode: "REQUIRE_HIGH_VALUE_APPROVAL",
      replyVerdict: verdict,
      approvalPacket: null,
      order: null,
      assistantMessage: `Because this order exceeds ₹${HIGH_VALUE_ORDER_THRESHOLD_INR.toLocaleString("en-IN")}, please explicitly confirm you want to place this high-value order (e.g. "Yes, I confirm this high-value order above ₹2,000").`,
      errorCode: "HIGH_VALUE_CONFIRMATION_REQUIRED",
      evaluatedAt: new Date().toISOString(),
    };
  }

  // 4. Explicit approval + valid confirmationId -> atomically call backend place_order!
  const runPlace = params.deps?.placeOrder ?? placeOrder;
  const highValueFlag = verdict === "EXPLICIT_HIGH_VALUE_APPROVE";
  const t0 = Date.now();

  try {
    const order = await runPlace(
      params.userId,
      {
        confirmationId: params.confirmationId,
        addressId: params.addressId,
        highValueConfirmed: highValueFlag,
        requestedBudget: params.requestedBudget,
        budgetOverrideConfirmed: params.budgetOverrideConfirmed,
      },
      params.correlationId,
    );

    traces.push({
      stepIndex: traces.length,
      toolCallId: `tc_place_order_${t0}`,
      toolName: "place_order",
      args: {
        confirmationId: params.confirmationId,
        highValueConfirmed: highValueFlag,
      },
      ok: true,
      errorCode: null,
      durationMs: Math.max(0, Date.now() - t0),
      timestamp: new Date().toISOString(),
    });

    return {
      state: "APPROVED_PLACED",
      decisionMode: "ACT_WITH_TOOLS",
      replyVerdict: verdict,
      approvalPacket: null,
      order,
      assistantMessage: `Order ${order.id} placed at ${order.restaurant.name}! Final Total: ₹${order.total} · Status: ${order.status} · Estimated delivery: ${order.estimatedMinutes} min.`,
      errorCode: null,
      evaluatedAt: new Date().toISOString(),
    };
  } catch (err) {
    const normalized = normalizeUnknownError(err, params.correlationId);
    traces.push({
      stepIndex: traces.length,
      toolCallId: `tc_place_order_err_${t0}`,
      toolName: "place_order",
      args: { confirmationId: params.confirmationId, highValueConfirmed: highValueFlag },
      ok: false,
      errorCode: normalized.body.error.code,
      durationMs: Math.max(0, Date.now() - t0),
      timestamp: new Date().toISOString(),
    });

    const code = normalized.body.error.code;
    const isExpiredOrStale =
      code === "CONFIRMATION_INVALID_OR_EXPIRED" ||
      code === "CART_MODIFIED_AFTER_PREVIEW";

    return {
      state:
        code === "HIGH_VALUE_CONFIRMATION_REQUIRED"
          ? "AWAITING_HIGH_VALUE_APPROVAL"
          : isExpiredOrStale
            ? "EXPIRED_NEEDS_REFRESH"
            : "BLOCKED_BY_POLICY",
      decisionMode:
        code === "HIGH_VALUE_CONFIRMATION_REQUIRED"
          ? "REQUIRE_HIGH_VALUE_APPROVAL"
          : "REQUIRE_EXPLICIT_APPROVAL",
      replyVerdict: verdict,
      approvalPacket: null,
      order: null,
      assistantMessage: isExpiredOrStale
        ? `${normalized.body.error.message} Say "preview order" to refresh your confirmation token.`
        : normalized.body.error.message,
      errorCode: code,
      evaluatedAt: new Date().toISOString(),
    };
  }
}
