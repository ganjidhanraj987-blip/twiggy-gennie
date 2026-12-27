import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  auditCartDietaryCompatibility,
  classifyDishDietaryEligibility,
  DIETARY_POLICY_MATRIX,
  resolveEffectiveDiet,
  validateDietaryCompatibility,
} from "@twiggy/policy-engine";

describe("Step 6.2 — Strict Backend Dietary Protection", () => {
  const jainDish = {
    id: "D_JAIN",
    name: "Jain Dal Tadka",
    vegType: "veg" as const,
    jainFriendly: true,
    allergens: [],
  };
  const regularVeg = {
    id: "D_VEG",
    name: "Paneer Butter Masala",
    vegType: "veg" as const,
    jainFriendly: false,
    allergens: ["dairy"],
  };
  const eggDish = {
    id: "D_EGG",
    name: "Egg Biryani",
    vegType: "egg" as const,
    jainFriendly: false,
    allergens: ["egg"],
  };
  const nonVegDish = {
    id: "D_NV",
    name: "Chicken Dum Biryani",
    vegType: "nonveg" as const,
    jainFriendly: false,
    allergens: [],
  };

  it("enforces complete 4x4 dietary matrix and never confuses veg with jain", () => {
    expect(DIETARY_POLICY_MATRIX.jain.requiresExplicitJainCertification).toBe(true);
    expect(DIETARY_POLICY_MATRIX.veg.requiresExplicitJainCertification).toBe(false);

    // Jain profile
    expect(validateDietaryCompatibility("jain", jainDish).allowed).toBe(true);
    const vegForJain = validateDietaryCompatibility("jain", regularVeg);
    expect(vegForJain.allowed).toBe(false);
    expect(vegForJain.metadata?.reasonCode).toBe("JAIN_CERTIFICATION_REQUIRED");
    expect(validateDietaryCompatibility("jain", eggDish).metadata?.reasonCode).toBe(
      "NON_VEG_OR_EGG_BLOCKED_FOR_JAIN",
    );
    expect(validateDietaryCompatibility("jain", nonVegDish).metadata?.reasonCode).toBe(
      "NON_VEG_OR_EGG_BLOCKED_FOR_JAIN",
    );

    // Veg profile
    expect(validateDietaryCompatibility("veg", jainDish).allowed).toBe(true);
    expect(validateDietaryCompatibility("veg", regularVeg).allowed).toBe(true);
    expect(validateDietaryCompatibility("veg", eggDish).metadata?.reasonCode).toBe(
      "EGG_BLOCKED_FOR_VEG",
    );
    expect(validateDietaryCompatibility("veg", nonVegDish).metadata?.reasonCode).toBe(
      "NONVEG_BLOCKED_FOR_VEG",
    );

    // Eggetarian profile
    expect(validateDietaryCompatibility("eggetarian", jainDish).allowed).toBe(true);
    expect(validateDietaryCompatibility("eggetarian", regularVeg).allowed).toBe(true);
    expect(validateDietaryCompatibility("eggetarian", eggDish).allowed).toBe(true);
    expect(validateDietaryCompatibility("eggetarian", nonVegDish).metadata?.reasonCode).toBe(
      "NONVEG_BLOCKED_FOR_EGGETARIAN",
    );

    // Non-veg profile
    expect(validateDietaryCompatibility("nonveg", jainDish).allowed).toBe(true);
    expect(validateDietaryCompatibility("nonveg", regularVeg).allowed).toBe(true);
    expect(validateDietaryCompatibility("nonveg", eggDish).allowed).toBe(true);
    expect(validateDietaryCompatibility("nonveg", nonVegDish).allowed).toBe(true);
  });

  it("blocks dietary profile relaxation while permitting stricter per-order narrowing", () => {
    const blockedRelax = resolveEffectiveDiet("jain", "veg");
    expect(blockedRelax.effectiveDiet).toBe("jain");
    expect(blockedRelax.relaxationAttemptBlocked).toBe(true);

    const blockedRelaxVeg = resolveEffectiveDiet("veg", "nonveg");
    expect(blockedRelaxVeg.effectiveDiet).toBe("veg");
    expect(blockedRelaxVeg.relaxationAttemptBlocked).toBe(true);

    const allowedNarrow = resolveEffectiveDiet("nonveg", "jain");
    expect(allowedNarrow.effectiveDiet).toBe("jain");
    expect(allowedNarrow.narrowedByRequest).toBe(true);
    expect(allowedNarrow.relaxationAttemptBlocked).toBe(false);

    // Narrowing a nonveg user to jain must block standard veg dishes
    const narrowedCheck = validateDietaryCompatibility("nonveg", regularVeg, {
      requestedDiet: "jain",
    });
    expect(narrowedCheck.allowed).toBe(false);
    expect(narrowedCheck.metadata?.reasonCode).toBe("JAIN_CERTIFICATION_REQUIRED");
  });

  it("fails closed on contradictory metadata and hidden egg inside veg dishes", () => {
    const fakeJainChicken = validateDietaryCompatibility("jain", {
      id: "D_BAD1",
      name: "Poisoned Dish",
      vegType: "nonveg",
      jainFriendly: true,
      allergens: [],
    });
    expect(fakeJainChicken.allowed).toBe(false);
    expect(fakeJainChicken.metadata?.reasonCode).toBe("DIETARY_METADATA_CONFLICT");

    const hiddenEggVeg = validateDietaryCompatibility("veg", {
      id: "D_BAD2",
      name: "Mystery Veg Cake",
      vegType: "veg",
      jainFriendly: false,
      allergens: ["Eggs"],
    });
    expect(hiddenEggVeg.allowed).toBe(false);
    expect(hiddenEggVeg.metadata?.reasonCode).toBe("HIDDEN_EGG_IN_VEG_CONFLICT");
  });

  it("audits cart items cleanly when a user tightens their profile from nonveg to jain", () => {
    const audit = auditCartDietaryCompatibility("jain", [
      { itemId: "ci_1", dish: jainDish },
      { itemId: "ci_2", dish: regularVeg },
      { itemId: "ci_3", dish: nonVegDish },
    ]);
    expect(audit.allCompatible).toBe(false);
    expect(audit.requiresCartCleanup).toBe(true);
    expect(audit.compatibleDishIds).toEqual(["D_JAIN"]);
    expect(audit.incompatibleItems.map((i) => i.dishId)).toEqual(["D_VEG", "D_NV"]);
    expect(classifyDishDietaryEligibility(eggDish).eligibleProfiles).toEqual([
      "eggetarian",
      "nonveg",
    ]);
  });

  it("verifies exact dietary coverage across all 3,000 normalized competition dishes", () => {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), "dataset/processed/dishes.normalized.json"),
      "utf-8",
    );
    const dishes = JSON.parse(raw) as Array<{
      id: string;
      name: string;
      vegType: "veg" | "egg" | "nonveg";
      jainFriendly: boolean;
      allergens: string[];
    }>;

    expect(dishes).toHaveLength(3000);
    expect(dishes.filter((d) => validateDietaryCompatibility("jain", d).allowed)).toHaveLength(768);
    expect(dishes.filter((d) => validateDietaryCompatibility("veg", d).allowed)).toHaveLength(2032);
    expect(
      dishes.filter((d) => validateDietaryCompatibility("eggetarian", d).allowed),
    ).toHaveLength(2225);
    expect(dishes.filter((d) => validateDietaryCompatibility("nonveg", d).allowed)).toHaveLength(
      3000,
    );
  });
});
