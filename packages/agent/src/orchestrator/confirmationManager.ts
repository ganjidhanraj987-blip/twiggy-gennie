import type {
  GenieDecisionMode,
  GenieExtractedConstraints,
  GenieIntentInterpretation,
  GenieToolTraceEntry,
  OrderApprovalPacket,
  OrderPreviewView,
  OrderView,
} from "@twiggy/contracts";
import type { GenieToolCommerceDeps } from "../llm/tools";
import {
  buildOrderApprovalPacket,
  executeApprovedOrderPlacement,
  formatOrderApprovalPresentation,
  prepareOrderApproval,
} from "./orderApprovalWorkflow";
import type { GenieUserSafetyProfile } from "./types";

export interface ConfirmationCoordinationResult {
  decisionMode: GenieDecisionMode;
  preview: OrderPreviewView | null;
  approvalPacket: OrderApprovalPacket | null;
  order: OrderView | null;
  summaryText: string;
  errorCode: string | null;
  clearPendingConfirmation?: boolean;
}

/**
 * Formats an itemized, server-verified order preview covering all 10 Step 8.6 checklist items.
 */
export function formatApprovalSummary(
  preview: OrderPreviewView,
  profile: Pick<GenieUserSafetyProfile, "diet" | "allergens"> = { diet: "veg", allergens: [] },
): string {
  const packet = buildOrderApprovalPacket({ preview, profile });
  return formatOrderApprovalPresentation(packet);
}

/**
 * Component 6 — Confirmation Manager (Step 8.2 + Step 8.6 Order Approval Workflow).
 * Delegates to `prepareOrderApproval()` and `executeApprovedOrderPlacement()`, ensuring
 * `place_order` is invoked ONLY after explicit user approval + valid backend confirmationId.
 */
export async function coordinateConfirmation(params: {
  userId: string;
  profile?: Pick<GenieUserSafetyProfile, "diet" | "allergens">;
  userMessage?: string;
  interpretation: GenieIntentInterpretation;
  constraints: GenieExtractedConstraints;
  pendingConfirmationId?: string;
  pendingRequiresHighValueConfirm?: boolean;
  correlationId?: string;
  deps?: Partial<Pick<GenieToolCommerceDeps, "previewOrder" | "placeOrder">>;
  toolTraces: GenieToolTraceEntry[];
}): Promise<ConfirmationCoordinationResult> {
  const profile = params.profile ?? {
    diet: params.constraints.effectiveDiet,
    allergens: params.constraints.effectiveAllergens,
  };

  // Path A: User replied while a backend confirmationId is pending -> strict approval check
  if (
    params.interpretation.intent === "confirm_order" &&
    params.pendingConfirmationId
  ) {
    const res = await executeApprovedOrderPlacement({
      userId: params.userId,
      confirmationId: params.pendingConfirmationId,
      userReply: params.userMessage ?? "Yes, confirm order",
      explicitApproved: params.interpretation.explicitApprovalDetected,
      highValueConfirmed: params.interpretation.explicitHighValueApprovalDetected,
      requiresHighValueConfirm: Boolean(params.pendingRequiresHighValueConfirm),
      requestedBudget: params.constraints.requestedBudgetInr ?? undefined,
      correlationId: params.correlationId,
      deps: params.deps,
      toolTraces: params.toolTraces,
    });

    return {
      decisionMode: res.decisionMode,
      preview: null,
      approvalPacket: res.approvalPacket,
      order: res.order,
      summaryText: res.assistantMessage,
      errorCode: res.errorCode,
      clearPendingConfirmation:
        res.state === "APPROVED_PLACED" ||
        res.state === "DECLINED_BY_USER" ||
        res.state === "EXPIRED_NEEDS_REFRESH",
    };
  }

  // Path B: Generate server-verified preview_order + 10-point OrderApprovalPacket & ask for approval
  const prep = await prepareOrderApproval({
    userId: params.userId,
    profile,
    requestedBudget: params.constraints.requestedBudgetInr ?? undefined,
    requestedAllergens:
      params.constraints.requestedAllergens.length > 0
        ? params.constraints.requestedAllergens
        : undefined,
    correlationId: params.correlationId,
    deps: params.deps,
    toolTraces: params.toolTraces,
  });

  const packet = prep.approvalPacket;
  const preview: OrderPreviewView | null = packet
    ? {
        confirmationId: packet.confirmationId,
        expiresAt: packet.expiresAt,
        expiresInSeconds: packet.expiresInSeconds,
        cartVersion: packet.cartVersion,
        cartHash: packet.cartHash,
        restaurant: packet.restaurant,
        deliveryAddress: packet.deliveryAddress,
        items: packet.items.map((it, i) => ({
          id: `item_${i + 1}`,
          dishId: it.dishId,
          dishName: it.dishName,
          vegType: it.vegType,
          jainFriendly: it.jainFriendly,
          allergens: it.allergens,
          allergenNotice: it.allergenNotice,
          unitPrice: it.unitPriceInr,
          quantity: it.quantity,
          lineTotal: it.lineTotalInr,
          prepMinutes: 10,
          available: true,
        })),
        pricing: packet.pricing,
        requiresHighValueConfirm: packet.requiresHighValueConfirm,
        warnings: packet.warnings,
      }
    : null;

  return {
    decisionMode: prep.decisionMode,
    preview,
    approvalPacket: packet,
    order: null,
    summaryText: prep.assistantMessage,
    errorCode: prep.errorCode,
  };
}
