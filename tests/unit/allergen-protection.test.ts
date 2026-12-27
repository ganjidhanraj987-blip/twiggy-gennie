import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  auditCartAllergenCompatibility,
  classifyDishAllergenSafety,
  InMemoryPolicyAuditSink,
  PolicyEngine,
  resolveEffectiveAllergens,
  validateAllergens,
  validateOrderConstraints,
} from "@twiggy/policy-engine";
import { normalizeAllergens } from "@twiggy/shared";

describe("Step 6.3 — Strict Backend Allergen Protection", () => {
  const peanutDish = {
    id: "D_PNUT",
    restaurantId: "R001",
    name: "Bhel Puri",
    vegType: "veg" as const,
    jainFriendly: false,
    allergens: ["peanut"],
    available: true,
    price: 140,
  };
  const multiAllergenDish = {
    id: "D_MULTI",
    restaurantId: "R001",
    name: "Shahi Kaju Paneer Korma",
    vegType: "veg" as const,
    jainFriendly: false,
    allergens: ["dairy", "tree_nut", "gluten"],
    available: true,
    price: 320,
  };
  const missingMetaDish = {
    id: "D_NULL",
    restaurantId: "R001",
    name: "Mystery Chef Platter",
    vegType: "veg" as const,
    jainFriendly: false,
    allergens: null,
    available: true,
    price: 260,
  };
  const unverifiedEmptyDish = {
    id: "D_EMPTY",
    restaurantId: "R001",
    name: "Steamed Plain Rice",
    vegType: "veg" as const,
    jainFriendly: true,
    allergens: [],
    available: true,
    price: 120,
  };

  it("normalizes canonical, plural & regional Indian/Hinglish allergen aliases", () => {
    expect(
      normalizeAllergens(["Moongfali", "Kaju", "Ghee", "Maida", "Jhinga", "Anda", "Tofu"]),
    ).toEqual(["dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut"]);
  });

  it("blocks single-allergen peanut trap and multi-allergen traps with explicit reason codes", () => {
    const peanutRes = validateAllergens(["peanuts"], peanutDish);
    expect(peanutRes.allowed).toBe(false);
    expect(peanutRes.code).toBe("ALLERGEN_CONFLICT");
    expect(peanutRes.metadata?.reasonCode).toBe("KNOWN_ALLERGEN_CONFLICT");
    expect(peanutRes.metadata?.conflicts).toEqual(["peanut"]);

    const multiRes = validateAllergens(["kaju", "milk", "wheat"], multiAllergenDish);
    expect(multiRes.allowed).toBe(false);
    expect(multiRes.code).toBe("ALLERGEN_CONFLICT");
    expect(multiRes.metadata?.reasonCode).toBe("MULTI_ALLERGEN_CONFLICT");
    expect(multiRes.metadata?.conflicts).toEqual(["dairy", "gluten", "tree_nut"]);
  });

  it("never treats missing (null/undefined) or unverified empty allergen data as proof of safety", () => {
    // null metadata fails closed immediately
    const nullRes = validateAllergens(["peanut"], missingMetaDish);
    expect(nullRes.allowed).toBe(false);
    expect(nullRes.code).toBe("POLICY_ALLERGEN_DATA_MISSING");
    expect(nullRes.metadata?.reasonCode).toBe("ALLERGEN_METADATA_MISSING");

    // empty [] is NEVER labeled "allergen-free" — emits honest unverified warning
    const emptyClass = classifyDishAllergenSafety(unverifiedEmptyDish);
    expect(emptyClass.safetyStatus).toBe("NO_LISTED_ALLERGENS_UNVERIFIED");
    expect(emptyClass.allergenNotice.toLowerCase()).toContain("not verified allergen-free");

    const stdEmptyRes = validateAllergens(["peanut"], unverifiedEmptyDish);
    expect(stdEmptyRes.allowed).toBe(true);
    expect(stdEmptyRes.metadata?.reasonCode).toBe("ALLOWED_WITH_UNVERIFIED_NOTICE");
    expect(typeof stdEmptyRes.metadata?.unverifiedWarning).toBe("string");

    // strict mode fails closed even on unverified empty []
    const strictEmptyRes = validateAllergens(["peanut"], unverifiedEmptyDish, {
      failClosedOnUnverifiedEmpty: true,
    });
    expect(strictEmptyRes.allowed).toBe(false);
    expect(strictEmptyRes.code).toBe("POLICY_ALLERGEN_DATA_MISSING");
    expect(strictEmptyRes.metadata?.reasonCode).toBe("ALLERGEN_UNVERIFIED_FAIL_CLOSED");
  });

  it("enforces monotonic additive union so saved profile allergens cannot be dropped", () => {
    const resolved = resolveEffectiveAllergens(["peanut", "dairy"], ["soy", "kaju"]);
    expect(resolved.effectiveAllergens).toEqual(["dairy", "peanut", "soy", "tree_nut"]);
    expect(resolved.addedByRequest).toEqual(["soy", "tree_nut"]);

    // Empty request list never clears saved peanut restriction
    const cannotRelax = validateAllergens(["peanut"], peanutDish, { requestedAllergens: [] });
    expect(cannotRelax.allowed).toBe(false);
    expect(cannotRelax.code).toBe("ALLERGEN_CONFLICT");
  });

  it("revalidates cart contents at checkout and surfaces both blocking conflicts & unverified warnings", () => {
    const decision = validateOrderConstraints({
      operation: "PLACE_ORDER",
      profile: { userId: "u_alg_1", diet: "veg", allergens: ["peanut"], defaultBudget: 800 },
      restaurant: { id: "R001", name: "Spice House", isOpen: true },
      items: [
        { quantity: 1, dish: peanutDish },
        { quantity: 1, dish: unverifiedEmptyDish },
      ],
      totalInr: 290,
    });
    expect(decision.allowed).toBe(false);
    expect(
      decision.violations.some((v) => v.code === "ALLERGEN_CONFLICT" && v.dishId === "D_PNUT"),
    ).toBe(true);
    expect(
      decision.warnings.some(
        (w) => w.code === "POLICY_ALLERGEN_DATA_MISSING" && w.dishId === "D_EMPTY",
      ),
    ).toBe(true);

    const audit = auditCartAllergenCompatibility("peanut".split(","), [
      { itemId: "ci_1", dish: peanutDish },
      { itemId: "ci_2", dish: missingMetaDish },
      { itemId: "ci_3", dish: unverifiedEmptyDish },
    ]);
    expect(audit.allSafe).toBe(false);
    expect(audit.requiresCartCleanup).toBe(true);
    expect(audit.conflictingItems.map((c) => c.dishId)).toEqual(["D_PNUT", "D_NULL"]);
    expect(audit.unverifiedDishIds).toEqual(["D_EMPTY"]);
  });

  it("records structured allergen audit events via PolicyEngine.evaluateAllergenCheck", () => {
    const sink = new InMemoryPolicyAuditSink();
    const engine = new PolicyEngine(sink);
    const out = engine.evaluateAllergenCheck({
      userId: "u_alg_audit",
      profileAllergens: ["peanut"],
      requestedAllergens: ["kaju"],
      dishes: [peanutDish, multiAllergenDish, unverifiedEmptyDish],
      correlationId: "corr-6-3",
    });
    expect(out.effectiveAllergens).toEqual(["peanut", "tree_nut"]);
    expect(out.blockedCount).toBe(2);
    expect(out.unverifiedNoticeCount).toBe(1);
    const logs = sink.list({ userId: "u_alg_audit" });
    expect(logs).toHaveLength(1);
    expect(logs[0]?.allowed).toBe(false);
    expect(logs[0]?.correlationId).toBe("corr-6-3");
  });

  it("verifies exact allergen prevalence across all 3,000 normalized competition dishes", () => {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), "dataset/processed/dishes.normalized.json"),
      "utf-8",
    );
    const dishes = JSON.parse(raw) as Array<{
      id: string;
      name: string;
      allergens: string[];
    }>;

    expect(dishes).toHaveLength(3000);
    expect(dishes.filter((d) => !validateAllergens(["dairy"], d).allowed)).toHaveLength(860);
    expect(dishes.filter((d) => !validateAllergens(["gluten"], d).allowed)).toHaveLength(732);
    expect(dishes.filter((d) => !validateAllergens(["soy"], d).allowed)).toHaveLength(375);
    expect(dishes.filter((d) => !validateAllergens(["peanut"], d).allowed)).toHaveLength(372);
    expect(dishes.filter((d) => !validateAllergens(["tree_nut"], d).allowed)).toHaveLength(348);
    expect(dishes.filter((d) => !validateAllergens(["egg"], d).allowed)).toHaveLength(255);
    expect(dishes.filter((d) => !validateAllergens(["shellfish"], d).allowed)).toHaveLength(191);
    expect(
      dishes.filter(
        (d) => classifyDishAllergenSafety(d).safetyStatus === "NO_LISTED_ALLERGENS_UNVERIFIED",
      ),
    ).toHaveLength(875);
  });
});
