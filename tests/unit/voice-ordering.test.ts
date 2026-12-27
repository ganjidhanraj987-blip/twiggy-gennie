import { describe, expect, it, vi } from "vitest";
import {
  formatSpeechFriendlyReply,
  runVoiceOrderTurn,
  sanitizeVoiceTranscript,
  type GenieToolCommerceDeps,
  type GenieUserSafetyProfile,
} from "@twiggy/agent";
import {
  GenieVoiceTurnResponseSchema,
  type OrderPreviewView,
} from "@twiggy/contracts";

describe("Phase 10 · Step 10.4 — Voice Ordering (STT / TTS + Identical Approval Workflow)", () => {
  const profile: GenieUserSafetyProfile = {
    userId: "u_voice_104",
    city: "Hyderabad",
    diet: "veg",
    allergens: ["peanut"],
    defaultBudget: 500,
  };

  const samplePreview: OrderPreviewView = {
    confirmationId: "conf_voice_104",
    expiresAt: new Date(Date.now() + 300_000).toISOString(),
    expiresInSeconds: 300,
    cartVersion: 2,
    cartHash: "b".repeat(64),
    restaurant: {
      id: "R001",
      name: "Spice House",
      city: "Hyderabad",
      isOpen: true,
      estimatedMinutes: 24,
    },
    deliveryAddress: "Banjara Hills, Hyderabad",
    items: [
      {
        id: "ci_1",
        dishId: "D0001",
        dishName: "Mysore Masala Dosa",
        vegType: "veg",
        jainFriendly: false,
        allergens: [],
        allergenNotice: "No listed allergens in dataset",
        unitPrice: 180,
        quantity: 2,
        lineTotal: 360,
        prepMinutes: 10,
        available: true,
      },
    ],
    pricing: {
      currency: "INR",
      subtotal: 360,
      deliveryFee: 30,
      freeDeliveryApplied: false,
      freeDeliveryThreshold: 499,
      taxRatePercent: 5,
      taxAmount: 18,
      total: 408,
      requiresHighValueConfirm: false,
    },
    requiresHighValueConfirm: false,
    warnings: [],
  };

  const placedOrder = {
    id: "ord_voice_104",
    userId: profile.userId,
    confirmationId: "conf_voice_104",
    status: "PLACED" as const,
    isCancellable: true,
    restaurant: { id: "R001", name: "Spice House", city: "Hyderabad" },
    subtotal: 360,
    deliveryFee: 30,
    taxAmount: 18,
    total: 408,
    estimatedMinutes: 24,
    deliveryAddress: "Banjara Hills, Hyderabad",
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
        note: "Order placed",
      },
    ],
  };

  it("sanitizes hesitation fillers and formats natural TTS-friendly Indian rupee speech", () => {
    expect(sanitizeVoiceTranscript("  uh um hmm preview my order  ")).toBe("preview my order");
    expect(formatSpeechFriendlyReply("Total ₹408 · 4.6★ · 2× Dosa")).toContain("408 rupees");
    expect(formatSpeechFriendlyReply("Total ₹408 · 4.6★ · 2× Dosa")).toContain("4.6 stars");
  });

  it("rejects low-confidence noisy STT transcripts (<0.35) with 0 commerce tool calls", async () => {
    const mockPlace = vi.fn();
    const mockPreview = vi.fn();

    const lowConf = GenieVoiceTurnResponseSchema.parse(
      await runVoiceOrderTurn({
        userId: profile.userId,
        profile,
        transcript: "yes place order",
        confidence: 0.21,
        locale: "en-IN",
        pendingConfirmationId: "conf_voice_104",
        deps: { placeOrder: mockPlace, previewOrder: mockPreview },
      }),
    );

    expect(lowConf.lowConfidenceRepeatRequested).toBe(true);
    expect(lowConf.approvalWorkflowEnforced).toBe(true);
    expect(lowConf.orchestration).toBeNull();
    expect(lowConf.speechReplyText).toContain("repeat");
    expect(mockPlace).not.toHaveBeenCalled();
    expect(mockPreview).not.toHaveBeenCalled();
  });

  it("enforces the EXACT same server-verified approval workflow for voice as text (preview -> explicit confirm -> place)", async () => {
    const deps: Partial<GenieToolCommerceDeps> = {
      previewOrder: vi.fn().mockResolvedValue(samplePreview),
      placeOrder: vi.fn().mockResolvedValue(placedOrder),
    };

    // Turn 1 (Voice): "uh preview my order" -> mints server preview + reads total & explicit approval prompt; 0 placeOrder calls
    const previewTurn = GenieVoiceTurnResponseSchema.parse(
      await runVoiceOrderTurn({
        userId: profile.userId,
        profile,
        transcript: "uh preview my order",
        locale: "en-IN",
        confidence: 0.94,
        deps,
      }),
    );
    expect(previewTurn.channel).toBe("voice");
    expect(previewTurn.approvalWorkflowEnforced).toBe(true);
    expect(previewTurn.orchestration?.decisionMode).toBe("REQUIRE_EXPLICIT_APPROVAL");
    expect(previewTurn.speechReplyText).toContain("408 rupees");
    expect(previewTurn.speechReplyText).toContain("Yes, confirm order");
    expect(deps.placeOrder).not.toHaveBeenCalled();

    // Turn 2 (Voice High-Value Guard > ₹2,000): bare "yes" MUST NOT place a high-value order!
    const hvBlocked = GenieVoiceTurnResponseSchema.parse(
      await runVoiceOrderTurn({
        userId: profile.userId,
        profile,
        transcript: "yes",
        locale: "en-IN",
        confidence: 0.96,
        pendingConfirmationId: "conf_hv_voice",
        pendingRequiresHighValueConfirm: true,
        deps,
      }),
    );
    expect(hvBlocked.orchestration?.decisionMode).toBe("REQUIRE_HIGH_VALUE_APPROVAL");
    expect(deps.placeOrder).not.toHaveBeenCalled();

    // Turn 3 (Voice Explicit Approval <= ₹2,000): "Yes, confirm order" with valid confirmationId places order!
    const approvedTurn = GenieVoiceTurnResponseSchema.parse(
      await runVoiceOrderTurn({
        userId: profile.userId,
        profile,
        transcript: "Yes, confirm order",
        locale: "en-IN",
        confidence: 0.97,
        pendingConfirmationId: "conf_voice_104",
        pendingRequiresHighValueConfirm: false,
        deps,
      }),
    );
    expect(approvedTurn.orchestration?.orderResult?.id).toBe("ord_voice_104");
    expect(deps.placeOrder).toHaveBeenCalledWith(
      profile.userId,
      expect.objectContaining({ confirmationId: "conf_voice_104" }),
      undefined,
    );
  });
});
