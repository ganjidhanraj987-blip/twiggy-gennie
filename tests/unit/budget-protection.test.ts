import { describe, expect, it } from "vitest";
import { HIGH_VALUE_ORDER_THRESHOLD_INR } from "@twiggy/contracts";
import { calculateCartTotals } from "@twiggy/commerce";
import {
  computeMaxSubtotalForBudget,
  InMemoryPolicyAuditSink,
  PolicyEngine,
  validateBudget,
  validateOrderConstraints,
} from "@twiggy/policy-engine";

describe("Step 6.4 — Three-Concept Budget Protection & Hard ₹2,000 Threshold", () => {
  const sampleDish = {
    id: "D0005",
    restaurantId: "R001",
    name: "Paneer Biryani",
    vegType: "veg" as const,
    jainFriendly: false,
    allergens: ["dairy"],
    available: true,
    price: 277,
  };

  it("cleanly separates Concept 1 (defaultBudget), Concept 2 (requestedBudget), and Concept 3 (hard ₹2,000)", () => {
    // Concept 1: Exceeds saved defaultBudget (500) with no requestedBudget -> soft warning, allowed
    const defaultOnly = validateBudget(640, { defaultBudget: 500 });
    expect(defaultOnly.allowed).toBe(true);
    expect(defaultOnly.exceedsDefaultBudget).toBe(true);
    expect(defaultOnly.overDefaultByInr).toBe(140);
    expect(defaultOnly.reasonCode).toBe("DEFAULT_BUDGET_WARNING");

    // Concept 2: Exceeds explicit requestedBudget (300) in strict mode -> hard blocked
    const reqStrict = validateBudget(340, {
      defaultBudget: 500,
      requestedBudget: 300,
      strictRequestBudget: true,
    });
    expect(reqStrict.allowed).toBe(false);
    expect(reqStrict.exceedsRequestedBudget).toBe(true);
    expect(reqStrict.overRequestedByInr).toBe(40);
    expect(reqStrict.requiresBudgetOverrideConfirm).toBe(true);
    expect(reqStrict.reasonCode).toBe("REQUESTED_BUDGET_EXCEEDED");

    // Explicit user override of requestedBudget transitions to audited acknowledgment
    const reqOverride = validateBudget(340, {
      defaultBudget: 500,
      requestedBudget: 300,
      strictRequestBudget: true,
      budgetOverrideConfirmed: true,
    });
    expect(reqOverride.allowed).toBe(true);
    expect(reqOverride.requiresBudgetOverrideConfirm).toBe(false);
    expect(reqOverride.reasonCode).toBe("REQUESTED_BUDGET_OVERRIDE_ACKNOWLEDGED");

    // Concept 3: Hard ₹2,000 boundary — exact ₹2,000 does NOT trigger, ₹2,001 DOES trigger
    const exact2k = validateBudget(HIGH_VALUE_ORDER_THRESHOLD_INR, {
      defaultBudget: 5000,
      requestedBudget: 5000,
      highValueConfirmed: false,
    });
    expect(exact2k.requiresHighValueConfirm).toBe(false);
    expect(exact2k.allowed).toBe(true);

    const over2kEvenWithHighBudget = validateBudget(HIGH_VALUE_ORDER_THRESHOLD_INR + 1, {
      defaultBudget: 5000,
      requestedBudget: 5000,
      highValueConfirmed: false,
    });
    expect(over2kEvenWithHighBudget.requiresHighValueConfirm).toBe(true);
    expect(over2kEvenWithHighBudget.allowed).toBe(false);
    expect(over2kEvenWithHighBudget.reasonCode).toBe("HIGH_VALUE_RENEWED_CONFIRMATION_REQUIRED");
    expect(over2kEvenWithHighBudget.highValueConfirmationPrompt).toContain("₹2,001");
  });

  it("never silently exceeds requestedBudget during validateOrderConstraints (preview & place)", () => {
    // 1x Paneer Biryani (₹277) + ₹30 delivery + ₹14 GST = ₹321 > requested ₹300
    const pricing = calculateCartTotals([{ unitPrice: 277, quantity: 1 }]);
    expect(pricing.total).toBe(321);

    const blockedPreview = validateOrderConstraints({
      operation: "PREVIEW_ORDER",
      profile: { userId: "u_b1", diet: "veg", allergens: [], defaultBudget: 500 },
      restaurant: { id: "R001", name: "Spice House", isOpen: true },
      items: [{ quantity: 1, dish: sampleDish }],
      totalInr: pricing.total,
      requestedBudget: 300,
    });
    expect(blockedPreview.allowed).toBe(false);
    expect(blockedPreview.violations.some((v) => v.code === "POLICY_BUDGET_EXCEEDED")).toBe(true);

    // Same cart with explicit budgetOverrideConfirmed: true is permitted with warning
    const overriddenPreview = validateOrderConstraints({
      operation: "PREVIEW_ORDER",
      profile: { userId: "u_b1", diet: "veg", allergens: [], defaultBudget: 500 },
      restaurant: { id: "R001", name: "Spice House", isOpen: true },
      items: [{ quantity: 1, dish: sampleDish }],
      totalInr: pricing.total,
      requestedBudget: 300,
      budgetOverrideConfirmed: true,
    });
    expect(overriddenPreview.allowed).toBe(true);
    expect(overriddenPreview.warnings.some((w) => w.code === "POLICY_BUDGET_EXCEEDED")).toBe(true);
  });

  it("enforces renewed high-value confirmation for bulk office order (10x Paneer Biryani = ₹2,909)", () => {
    const pricing = calculateCartTotals([{ unitPrice: 277, quantity: 10 }]);
    expect(pricing.subtotal).toBe(2770);
    expect(pricing.freeDeliveryApplied).toBe(true);
    expect(pricing.total).toBe(2909);
    expect(pricing.requiresHighValueConfirm).toBe(true);

    // Preview succeeds with requiresHighValueConfirm=true + warning
    const previewDecision = validateOrderConstraints({
      operation: "PREVIEW_ORDER",
      profile: { userId: "u_office", diet: "veg", allergens: [], defaultBudget: 5000 },
      restaurant: { id: "R001", name: "Spice House", isOpen: true },
      items: [{ quantity: 10, dish: sampleDish }],
      totalInr: pricing.total,
    });
    expect(previewDecision.allowed).toBe(true);
    expect(previewDecision.requiresHighValueConfirm).toBe(true);

    // Place WITHOUT renewed confirmation fails closed
    const placeUnconfirmed = validateOrderConstraints({
      operation: "PLACE_ORDER",
      profile: { userId: "u_office", diet: "veg", allergens: [], defaultBudget: 5000 },
      restaurant: { id: "R001", name: "Spice House", isOpen: true },
      items: [{ quantity: 10, dish: sampleDish }],
      totalInr: pricing.total,
      highValueConfirmed: false,
    });
    expect(placeUnconfirmed.allowed).toBe(false);
    expect(
      placeUnconfirmed.violations.some((v) => v.code === "HIGH_VALUE_CONFIRMATION_REQUIRED"),
    ).toBe(true);

    // Place WITH renewed confirmation succeeds
    const placeConfirmed = validateOrderConstraints({
      operation: "PLACE_ORDER",
      profile: { userId: "u_office", diet: "veg", allergens: [], defaultBudget: 5000 },
      restaurant: { id: "R001", name: "Spice House", isOpen: true },
      items: [{ quantity: 10, dish: sampleDish }],
      totalInr: pricing.total,
      highValueConfirmed: true,
    });
    expect(placeConfirmed.allowed).toBe(true);
    expect(placeConfirmed.requiresHighValueConfirm).toBe(true);
  });

  it("computes exact all-inclusive max subtotal matching calculateCartTotals()", () => {
    for (const target of [150, 300, 350, 500, 2000]) {
      const est = computeMaxSubtotalForBudget(target);
      const calcAtMax = calculateCartTotals([
        { unitPrice: est.maxAllowedSubtotalInr, quantity: 1 },
      ]);
      expect(calcAtMax.total).toBeLessThanOrEqual(target);
      expect(calcAtMax.total).toBe(est.resultingTotalInr);

      const calcAbove = calculateCartTotals([
        { unitPrice: est.maxAllowedSubtotalInr + 1, quantity: 1 },
      ]);
      expect(calcAbove.total).toBeGreaterThan(target);
    }
  });

  it("audits budget evaluations via PolicyEngine.evaluateBudgetCheck()", () => {
    const sink = new InMemoryPolicyAuditSink();
    const engine = new PolicyEngine(sink);
    const out = engine.evaluateBudgetCheck({
      userId: "u_budget_audit",
      totalInr: 2450,
      defaultBudget: 600,
      requestedBudget: 2500,
      highValueConfirmed: false,
      correlationId: "corr-6-4",
    });
    expect(out.allowed).toBe(false);
    expect(out.requiresHighValueConfirm).toBe(true);
    expect(out.reasonCode).toBe("HIGH_VALUE_RENEWED_CONFIRMATION_REQUIRED");
    const logs = sink.list({ userId: "u_budget_audit" });
    expect(logs).toHaveLength(1);
    expect(logs[0]?.requiresHighValueConfirm).toBe(true);
    expect(logs[0]?.correlationId).toBe("corr-6-4");
  });
});
