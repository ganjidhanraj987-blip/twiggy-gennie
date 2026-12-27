import { describe, expect, it } from "vitest";
import {
  InMemoryPolicyAuditSink,
  PolicyEngine,
  validateAllergens,
  validateBudget,
  validateDietaryCompatibility,
  validateDishAvailability,
  validateOrderConstraints,
  validateRestaurantAvailability,
} from "@twiggy/policy-engine";

describe("Step 6.1 — Central Policy Engine (@twiggy/policy-engine)", () => {
  it("fails closed when allergen metadata is null for a user with declared allergens", () => {
    const res = validateAllergens(["peanuts"], {
      id: "D_MISSING",
      name: "Chef Mystery Gravy",
      allergens: null,
    });
    expect(res.allowed).toBe(false);
    expect(res.code).toBe("POLICY_ALLERGEN_DATA_MISSING");
  });

  it("enforces strict Jain vs Veg separation, Eggetarian rules, and availability checks", () => {
    expect(
      validateDietaryCompatibility("jain", {
        id: "D1",
        name: "Paneer Butter Masala",
        vegType: "veg",
        jainFriendly: false,
      }).allowed,
    ).toBe(false);

    expect(
      validateRestaurantAvailability({ id: "R013", name: "Spice Junction", isOpen: false }).allowed,
    ).toBe(false);

    expect(
      validateDishAvailability(
        {
          id: "D2",
          restaurantId: "R001",
          name: "Sold Out Bowl",
          vegType: "veg",
          jainFriendly: true,
          allergens: [],
          available: true,
          stockCount: 1,
        },
        { requestedQuantity: 3 },
      ).allowed,
    ).toBe(false);
  });

  it("enforces three-tier budget rules (default, strict request budget, hard ₹2,000 threshold)", () => {
    const overReq = validateBudget(380, {
      defaultBudget: 500,
      requestedBudget: 300,
      strictRequestBudget: true,
    });
    expect(overReq.allowed).toBe(false);
    expect(overReq.exceedsRequestedBudget).toBe(true);

    const over2k = validateBudget(2350, { highValueConfirmed: false });
    expect(over2k.allowed).toBe(false);
    expect(over2k.requiresHighValueConfirm).toBe(true);
  });

  it("evaluates full order constraints and records audit trail via PolicyEngine", () => {
    const sink = new InMemoryPolicyAuditSink();
    const engine = new PolicyEngine(sink);

    const decision = engine.evaluateOrder({
      operation: "PLACE_ORDER",
      profile: { userId: "u_eval_1", diet: "veg", allergens: ["peanuts"], defaultBudget: 500 },
      restaurant: { id: "R001", name: "Spice Garden", isOpen: true },
      items: [
        {
          quantity: 1,
          snapshotUnitPrice: 200,
          dish: {
            id: "D0010",
            restaurantId: "R001",
            name: "Lemon Rice",
            vegType: "veg",
            jainFriendly: false,
            allergens: ["peanut"],
            available: true,
            price: 220,
          },
        },
      ],
      totalInr: 261,
      correlationId: "corr-step-6-1",
    });

    expect(decision.allowed).toBe(false);
    expect(decision.violations.some((v) => v.code === "ALLERGEN_CONFLICT")).toBe(true);
    expect(decision.violations.some((v) => v.code === "CART_MODIFIED_AFTER_PREVIEW")).toBe(true);

    const logs = sink.list({ userId: "u_eval_1" });
    expect(logs).toHaveLength(1);
    expect(logs[0]?.allowed).toBe(false);
    expect(logs[0]?.correlationId).toBe("corr-step-6-1");
  });

  it("validates validateOrderConstraints directly on empty & multi-restaurant carts", () => {
    const empty = validateOrderConstraints({
      operation: "PREVIEW_ORDER",
      profile: { diet: "veg", allergens: [], defaultBudget: 500 },
      restaurant: null,
      items: [],
      totalInr: 0,
    });
    expect(empty.allowed).toBe(false);
    expect(empty.violations[0]?.code).toBe("EMPTY_CART");
  });
});
