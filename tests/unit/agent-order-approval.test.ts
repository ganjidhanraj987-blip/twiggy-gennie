import { describe, expect, it, vi } from "vitest";
import {
  buildOrderApprovalPacket,
  classifyApprovalReply,
  executeApprovedOrderPlacement,
  formatOrderApprovalPresentation,
  prepareOrderApproval,
  runGenieTurn,
  type GenieToolCommerceDeps,
  type GenieUserSafetyProfile,
} from "@twiggy/agent";
import {
  ERROR_CODES,
  GenieApprovalWorkflowResponseSchema,
  ORDER_APPROVAL_REQUIRED_CHECKLIST,
  OrderApprovalPacketSchema,
  type OrderPreviewView,
} from "@twiggy/contracts";
import { AppError } from "@twiggy/shared";

describe("Phase 08 · Step 8.6 — Order Approval Workflow (10-Point Checklist & Strict Gate)", () => {
  const jainProfile: GenieUserSafetyProfile = {
    userId: "u_appr_86",
    city: "Mumbai",
    diet: "jain",
    allergens: ["peanut"],
    defaultBudget: 600,
  };

  const standardPreview: OrderPreviewView = {
    confirmationId: "conf_std_86",
    expiresAt: new Date(Date.now() + 300_000).toISOString(),
    expiresInSeconds: 300,
    cartVersion: 3,
    cartHash: "a".repeat(64),
    restaurant: {
      id: "R001",
      name: "Sattvic Spice Mumbai",
      city: "Mumbai",
      isOpen: true,
      estimatedMinutes: 26,
    },
    deliveryAddress: "Bandra West, Mumbai",
    items: [
      {
        id: "ci_1",
        dishId: "D0011",
        dishName: "Jain Dal Tadka",
        vegType: "veg",
        jainFriendly: true,
        allergens: ["dairy"],
        allergenNotice: "Contains: dairy",
        unitPrice: 210,
        quantity: 2,
        lineTotal: 420,
        prepMinutes: 12,
        available: true,
      },
    ],
    pricing: {
      currency: "INR",
      subtotal: 420,
      deliveryFee: 30,
      freeDeliveryApplied: false,
      freeDeliveryThreshold: 499,
      taxRatePercent: 5,
      taxAmount: 21,
      total: 471,
      requiresHighValueConfirm: false,
    },
    requiresHighValueConfirm: false,
    warnings: [],
  };

  const highValuePreview: OrderPreviewView = {
    ...standardPreview,
    confirmationId: "conf_hv_86",
    items: [
      {
        ...standardPreview.items[0]!,
        quantity: 10,
        unitPrice: 250,
        lineTotal: 2500,
      },
    ],
    pricing: {
      currency: "INR",
      subtotal: 2500,
      deliveryFee: 0,
      freeDeliveryApplied: true,
      freeDeliveryThreshold: 499,
      taxRatePercent: 5,
      taxAmount: 125,
      total: 2625,
      requiresHighValueConfirm: true,
    },
    requiresHighValueConfirm: true,
    warnings: ["Orders above ₹2,000 require explicit renewed confirmation before placement."],
  };

  const placedOrder = {
    id: "ord_placed_86",
    userId: jainProfile.userId,
    confirmationId: "conf_std_86",
    status: "PLACED" as const,
    isCancellable: true,
    restaurant: { id: "R001", name: "Sattvic Spice Mumbai", city: "Mumbai" },
    subtotal: 420,
    deliveryFee: 30,
    taxAmount: 21,
    total: 471,
    estimatedMinutes: 26,
    deliveryAddress: "Bandra West, Mumbai",
    placedAt: new Date().toISOString(),
    cancelledAt: null,
    cancelReason: null,
    items: [],
    statusEvents: [
      {
        id: "ev_1",
        status: "PLACED" as const,
        timestamp: new Date().toISOString(),
        source: "checkout",
        note: "Order placed and accepted by Twiggy.",
      },
    ],
  };

  it("verifies all 10 mandatory Step 8.6 checklist items in OrderApprovalPacket & formatted text", () => {
    const packet = OrderApprovalPacketSchema.parse(
      buildOrderApprovalPacket({ preview: standardPreview, profile: jainProfile }),
    );

    for (const key of ORDER_APPROVAL_REQUIRED_CHECKLIST) {
      expect(packet.checklistVerified[key], `Checklist item ${key} must be true`).toBe(true);
    }
    expect(packet.dietarySummary.allJainCertified).toBe(true);
    expect(packet.dietarySummary.restrictedAllergensProtected).toEqual(["peanut"]);

    const text = formatOrderApprovalPresentation(packet);
    expect(text).toContain("Sattvic Spice Mumbai");
    expect(text).toContain("26 min");
    expect(text).toContain("2× Jain Dal Tadka");
    expect(text).toContain("₹210 each");
    expect(text).toContain("Subtotal: ₹420");
    expect(text).toContain("Final Total: ₹471");
    expect(text).toContain("100% Certified Jain-Friendly Veg");
    expect(text).toContain("conf_std_86");
    expect(text).toContain("Yes, confirm order");
  });

  it("classifies explicit approvals, declines, casual non-approvals & >₹2,000 renewed confirmations strictly", () => {
    // Casual positive comments MUST NEVER trigger order placement
    expect(
      classifyApprovalReply({ userReply: "Looks delicious!", requiresHighValueConfirm: false }),
    ).toBe("AMBIGUOUS_NOT_APPROVAL");
    expect(
      classifyApprovalReply({ userReply: "How much is GST?", requiresHighValueConfirm: false }),
    ).toBe("AMBIGUOUS_NOT_APPROVAL");

    // Explicit declines
    expect(
      classifyApprovalReply({ userReply: "No, wait edit cart", requiresHighValueConfirm: false }),
    ).toBe("EXPLICIT_DECLINE");
    expect(classifyApprovalReply({ userReply: "Cancel", requiresHighValueConfirm: true })).toBe(
      "EXPLICIT_DECLINE",
    );

    // Standard explicit approval (<= ₹2,000)
    expect(
      classifyApprovalReply({ userReply: "Yes, confirm order", requiresHighValueConfirm: false }),
    ).toBe("EXPLICIT_APPROVE");

    // High-value (> ₹2,000): bare "yes" is NOT renewed high-value approval
    expect(classifyApprovalReply({ userReply: "yes", requiresHighValueConfirm: true })).toBe(
      "EXPLICIT_APPROVE",
    );

    // High-value (> ₹2,000): explicit renewed confirmation succeeds
    expect(
      classifyApprovalReply({
        userReply: "Yes, I confirm this ₹2,625 high-value order",
        requiresHighValueConfirm: true,
      }),
    ).toBe("EXPLICIT_HIGH_VALUE_APPROVE");
    expect(
      classifyApprovalReply({
        userReply: "Yes, place order",
        requiresHighValueConfirm: true,
        highValueConfirmed: true,
      }),
    ).toBe("EXPLICIT_HIGH_VALUE_APPROVE");
  });

  it("never calls place_order on prepare, casual commentary, or explicit decline (revoking token on decline)", async () => {
    const mockPreview = vi.fn().mockResolvedValue(standardPreview);
    const mockPlace = vi.fn().mockResolvedValue(placedOrder);
    const mockRevoke = vi.fn().mockResolvedValue({ revoked: true });

    // Phase 1: prepareOrderApproval calls previewOrder ONLY
    const prep = GenieApprovalWorkflowResponseSchema.parse(
      await prepareOrderApproval({
        userId: jainProfile.userId,
        profile: jainProfile,
        deps: { previewOrder: mockPreview },
      }),
    );
    expect(prep.state).toBe("AWAITING_APPROVAL");
    expect(prep.approvalPacket?.confirmationId).toBe("conf_std_86");
    expect(mockPlace).not.toHaveBeenCalled();

    // Casual remark ("looks good") -> holds in AWAITING_APPROVAL, 0 placeOrder calls
    const casual = GenieApprovalWorkflowResponseSchema.parse(
      await executeApprovedOrderPlacement({
        userId: jainProfile.userId,
        confirmationId: "conf_std_86",
        userReply: "Looks good, nice price",
        requiresHighValueConfirm: false,
        deps: { placeOrder: mockPlace, revokeConfirmation: mockRevoke as never },
      }),
    );
    expect(casual.state).toBe("AWAITING_APPROVAL");
    expect(casual.replyVerdict).toBe("AMBIGUOUS_NOT_APPROVAL");
    expect(mockPlace).not.toHaveBeenCalled();

    // Explicit decline ("No, edit cart") -> revokes confirmationId, 0 placeOrder calls
    const declined = GenieApprovalWorkflowResponseSchema.parse(
      await executeApprovedOrderPlacement({
        userId: jainProfile.userId,
        confirmationId: "conf_std_86",
        userReply: "No, wait I want to edit cart",
        requiresHighValueConfirm: false,
        deps: { placeOrder: mockPlace, revokeConfirmation: mockRevoke as never },
      }),
    );
    expect(declined.state).toBe("DECLINED_BY_USER");
    expect(mockRevoke).toHaveBeenCalledWith(jainProfile.userId, "conf_std_86");
    expect(mockPlace).not.toHaveBeenCalled();
  });

  it("places order ONLY after explicit approval (and renewed approval above ₹2,000) and handles expired tokens cleanly", async () => {
    const mockPlace = vi
      .fn()
      .mockResolvedValue({ ...placedOrder, confirmationId: "conf_hv_86", total: 2625 });

    // 1. High-value >₹2,000 with bare "yes" -> HELD in AWAITING_HIGH_VALUE_APPROVAL (placeOrder NOT called)
    const bareYesHv = await executeApprovedOrderPlacement({
      userId: jainProfile.userId,
      confirmationId: highValuePreview.confirmationId,
      userReply: "yes",
      requiresHighValueConfirm: true,
      deps: { placeOrder: mockPlace },
    });
    expect(bareYesHv.state).toBe("AWAITING_HIGH_VALUE_APPROVAL");
    expect(bareYesHv.errorCode).toBe("HIGH_VALUE_CONFIRMATION_REQUIRED");
    expect(mockPlace).not.toHaveBeenCalled();

    // 2. High-value >₹2,000 with explicit renewed approval -> calls placeOrder(highValueConfirmed: true)!
    const renewedHv = await executeApprovedOrderPlacement({
      userId: jainProfile.userId,
      confirmationId: highValuePreview.confirmationId,
      userReply: "Yes, I explicitly confirm placing this ₹2,625 high-value order",
      requiresHighValueConfirm: true,
      deps: { placeOrder: mockPlace },
    });
    expect(renewedHv.state).toBe("APPROVED_PLACED");
    expect(renewedHv.order?.total).toBe(2625);
    expect(mockPlace).toHaveBeenCalledWith(
      jainProfile.userId,
      expect.objectContaining({ confirmationId: "conf_hv_86", highValueConfirmed: true }),
      undefined,
    );

    // 3. Expired confirmation -> EXPIRED_NEEDS_REFRESH instructing user to re-preview
    const expiredPlace = vi
      .fn()
      .mockRejectedValue(
        new AppError(
          ERROR_CODES.CONFIRMATION_INVALID_OR_EXPIRED,
          "Order confirmation has expired.",
          409,
        ),
      );
    const expiredRes = await executeApprovedOrderPlacement({
      userId: jainProfile.userId,
      confirmationId: "conf_expired",
      userReply: "Yes, confirm order",
      requiresHighValueConfirm: false,
      deps: { placeOrder: expiredPlace },
    });
    expect(expiredRes.state).toBe("EXPIRED_NEEDS_REFRESH");
    expect(expiredRes.errorCode).toBe("CONFIRMATION_INVALID_OR_EXPIRED");
    expect(expiredRes.assistantMessage).toContain("preview order");
  });

  it("integrates seamlessly into runGenieTurn(): preview emits approvalPacket & decline blocks placement", async () => {
    const deps: Partial<GenieToolCommerceDeps> = {
      previewOrder: vi.fn().mockResolvedValue(standardPreview),
      placeOrder: vi.fn().mockResolvedValue(placedOrder),
    };

    const previewTurn = await runGenieTurn({
      userId: jainProfile.userId,
      message: "Preview my order",
      profile: jainProfile,
      deps,
    });
    expect(previewTurn.decisionMode).toBe("REQUIRE_EXPLICIT_APPROVAL");
    expect(previewTurn.approvalPacket).not.toBeNull();
    expect(deps.placeOrder).not.toHaveBeenCalled();

    const declineTurn = await runGenieTurn({
      userId: jainProfile.userId,
      message: "No, wait don't place it",
      profile: jainProfile,
      pendingConfirmationId: "conf_std_86",
      deps,
    });
    expect(declineTurn.orderResult).toBeNull();
    expect(deps.placeOrder).not.toHaveBeenCalled();
  });
});
