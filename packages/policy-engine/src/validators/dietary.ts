import {
  DIETARY_REASON_CODES,
  DIETARY_STRICTNESS_RANK,
  DIET_TYPES,
  DISH_VEG_TYPES,
  type DietaryReasonCode,
  type DietType,
  type DishVegType,
} from "@twiggy/contracts";
import { normalizeAllergens } from "@twiggy/shared";
import type { PolicyCheckResult, PolicyDish } from "../types";

export interface DietaryPolicyRule {
  diet: DietType;
  strictnessRank: number;
  permittedVegTypes: readonly DishVegType[];
  requiresExplicitJainCertification: boolean;
  blocksEggAllergenInVeg: boolean;
  summary: string;
}

export interface EffectiveDietResolution {
  profileDiet: DietType | undefined;
  requestedDiet: DietType | undefined;
  effectiveDiet: DietType | undefined;
  narrowedByRequest: boolean;
  relaxationAttemptBlocked: boolean;
}

export interface CartDietaryAuditResult {
  effectiveDiet: DietType;
  allCompatible: boolean;
  compatibleDishIds: string[];
  incompatibleItems: Array<{
    itemId?: string;
    dishId: string;
    dishName: string;
    reasonCode: DietaryReasonCode;
    reason: string;
  }>;
  requiresCartCleanup: boolean;
}

/**
 * Canonical Step 6.2 backend dietary enforcement matrix.
 * Single source of truth for Commerce, API, Genie Agent, Remote MCP, and Web UI.
 */
export const DIETARY_POLICY_MATRIX: Readonly<Record<DietType, DietaryPolicyRule>> = {
  jain: {
    diet: "jain",
    strictnessRank: DIETARY_STRICTNESS_RANK.jain,
    permittedVegTypes: ["veg"],
    requiresExplicitJainCertification: true,
    blocksEggAllergenInVeg: true,
    summary:
      "Requires explicit jainFriendly === true AND vegType === 'veg'. Generic vegetarian dishes are strictly rejected.",
  },
  veg: {
    diet: "veg",
    strictnessRank: DIETARY_STRICTNESS_RANK.veg,
    permittedVegTypes: ["veg"],
    requiresExplicitJainCertification: false,
    blocksEggAllergenInVeg: true,
    summary:
      "Permits vegetarian dishes only (veg and Jain-certified veg). Rejects non-veg and egg dishes.",
  },
  eggetarian: {
    diet: "eggetarian",
    strictnessRank: DIETARY_STRICTNESS_RANK.eggetarian,
    permittedVegTypes: ["veg", "egg"],
    requiresExplicitJainCertification: false,
    blocksEggAllergenInVeg: false,
    summary:
      "Permits vegetarian and egg-inclusive dishes. Rejects all meat, poultry, and seafood (nonveg) dishes.",
  },
  nonveg: {
    diet: "nonveg",
    strictnessRank: DIETARY_STRICTNESS_RANK.nonveg,
    permittedVegTypes: ["veg", "egg", "nonveg"],
    requiresExplicitJainCertification: false,
    blocksEggAllergenInVeg: false,
    summary:
      "Permits all valid supported food categories (veg, egg, nonveg); still fails closed on corrupted metadata.",
  },
} as const;

function isValidDietType(value: unknown): value is DietType {
  return typeof value === "string" && (DIET_TYPES as readonly string[]).includes(value);
}

function isValidDishVegType(value: unknown): value is DishVegType {
  return typeof value === "string" && (DISH_VEG_TYPES as readonly string[]).includes(value);
}

/**
 * Monotonic strictness resolver:
 *  - Saved user profile diet can NEVER be relaxed by a request parameter, query filter, or LLM prompt.
 *  - A request may temporarily NARROW to a stricter diet (e.g. nonveg profile -> jain order).
 *  - Strictness hierarchy: jain (4) > veg (3) > eggetarian (2) > nonveg (1).
 */
export function resolveEffectiveDiet(
  profileDiet: DietType | undefined,
  requestedDiet: DietType | undefined,
): EffectiveDietResolution {
  if (!profileDiet) {
    return {
      profileDiet: undefined,
      requestedDiet,
      effectiveDiet: requestedDiet,
      narrowedByRequest: Boolean(requestedDiet),
      relaxationAttemptBlocked: false,
    };
  }

  if (!requestedDiet || requestedDiet === profileDiet) {
    return {
      profileDiet,
      requestedDiet,
      effectiveDiet: profileDiet,
      narrowedByRequest: false,
      relaxationAttemptBlocked: false,
    };
  }

  const profileRank = DIETARY_STRICTNESS_RANK[profileDiet];
  const requestedRank = DIETARY_STRICTNESS_RANK[requestedDiet];

  if (requestedRank > profileRank) {
    return {
      profileDiet,
      requestedDiet,
      effectiveDiet: requestedDiet,
      narrowedByRequest: true,
      relaxationAttemptBlocked: false,
    };
  }

  // Attempted relaxation (e.g. jain profile with ?diet=veg or ?diet=nonveg): block relaxation!
  return {
    profileDiet,
    requestedDiet,
    effectiveDiet: profileDiet,
    narrowedByRequest: false,
    relaxationAttemptBlocked: true,
  };
}

/**
 * Step 6.2 — Strict Fail-Closed Dietary Compatibility Validator.
 *
 * Guarantees:
 *  1. Never confuses generic vegetarian (`vegType: "veg", jainFriendly: false`) with Jain-friendly.
 *  2. Enforces veg, jain, eggetarian, and nonveg rules purely from structured DB columns.
 *  3. Detects cross-field metadata contradictions (`jainFriendly: true` on non-veg/egg, or
 *     `vegType: "veg"` carrying `"egg"` in allergens) and fails closed.
 *  4. Fails closed on missing/corrupted `vegType`, non-boolean `jainFriendly`, or unknown `diet`.
 */
export function validateDietaryCompatibility(
  diet: DietType,
  dish: Pick<PolicyDish, "id" | "name" | "vegType" | "jainFriendly"> & {
    allergens?: readonly string[] | null | undefined;
  },
  options?: { requestedDiet?: DietType },
): PolicyCheckResult {
  if (!isValidDietType(diet)) {
    return {
      allowed: false,
      code: "DIET_VIOLATION",
      category: "DIETARY",
      reason: `Unsupported dietary profile "${String(diet)}". Failing closed.`,
      metadata: {
        userDiet: diet,
        reasonCode: DIETARY_REASON_CODES.UNSUPPORTED_DIET_PROFILE,
      },
    };
  }

  const resolution = resolveEffectiveDiet(diet, options?.requestedDiet);
  const effectiveDiet = resolution.effectiveDiet ?? diet;

  // 1. Fail closed on missing or unrecognized structured dish vegType
  if (!isValidDishVegType(dish.vegType)) {
    return {
      allowed: false,
      code: "DIET_VIOLATION",
      category: "DIETARY",
      reason: `Dish "${dish.name}" (${dish.id}) is missing a valid dietary classification.`,
      metadata: {
        userDiet: diet,
        effectiveDiet,
        vegType: dish.vegType ?? null,
        reasonCode: DIETARY_REASON_CODES.DIETARY_METADATA_MISSING,
      },
    };
  }

  // 2. Cross-field integrity: jainFriendly === true is impossible on egg or nonveg dishes
  if (dish.jainFriendly === true && dish.vegType !== "veg") {
    return {
      allowed: false,
      code: "DIET_VIOLATION",
      category: "DIETARY",
      reason: `Dish "${dish.name}" (${dish.id}) has contradictory metadata (jainFriendly=true with vegType=${dish.vegType}). Failing closed.`,
      metadata: {
        userDiet: diet,
        effectiveDiet,
        vegType: dish.vegType,
        jainFriendly: dish.jainFriendly,
        reasonCode: DIETARY_REASON_CODES.DIETARY_METADATA_CONFLICT,
      },
    };
  }

  // 3. Cross-field hidden-egg check: a dish marked vegType="veg" that lists egg in allergens
  const normalizedAllergens = Array.isArray(dish.allergens)
    ? normalizeAllergens([...dish.allergens])
    : [];
  const containsHiddenEgg = dish.vegType === "veg" && normalizedAllergens.includes("egg");
  const rule = DIETARY_POLICY_MATRIX[effectiveDiet];

  if (containsHiddenEgg && rule.blocksEggAllergenInVeg) {
    return {
      allowed: false,
      code: "DIET_VIOLATION",
      category: "DIETARY",
      reason: `Dish "${dish.name}" (${dish.id}) lists egg in allergens despite veg classification and is blocked for ${effectiveDiet} profiles.`,
      metadata: {
        userDiet: diet,
        effectiveDiet,
        vegType: dish.vegType,
        allergens: normalizedAllergens,
        reasonCode: DIETARY_REASON_CODES.HIDDEN_EGG_IN_VEG_CONFLICT,
      },
    };
  }

  // 4. Profile-specific enforcement
  if (effectiveDiet === "jain") {
    if (dish.vegType !== "veg") {
      return {
        allowed: false,
        code: "DIET_VIOLATION",
        category: "DIETARY",
        reason: `Dish "${dish.name}" (${dish.id}) is ${dish.vegType} and strictly violates Jain dietary protection.`,
        metadata: {
          userDiet: diet,
          effectiveDiet,
          vegType: dish.vegType,
          jainFriendly: dish.jainFriendly,
          relaxationAttemptBlocked: resolution.relaxationAttemptBlocked,
          reasonCode: DIETARY_REASON_CODES.NON_VEG_OR_EGG_BLOCKED_FOR_JAIN,
        },
      };
    }
    if (dish.jainFriendly !== true) {
      return {
        allowed: false,
        code: "DIET_VIOLATION",
        category: "DIETARY",
        reason: `Dish "${dish.name}" (${dish.id}) is standard vegetarian, not certified Jain-friendly (jainFriendly must be true).`,
        metadata: {
          userDiet: diet,
          effectiveDiet,
          vegType: dish.vegType,
          jainFriendly: dish.jainFriendly,
          relaxationAttemptBlocked: resolution.relaxationAttemptBlocked,
          reasonCode: DIETARY_REASON_CODES.JAIN_CERTIFICATION_REQUIRED,
        },
      };
    }
  } else if (effectiveDiet === "veg") {
    if (dish.vegType === "nonveg") {
      return {
        allowed: false,
        code: "DIET_VIOLATION",
        category: "DIETARY",
        reason: `Dish "${dish.name}" (${dish.id}) is non-veg and violates vegetarian profile.`,
        metadata: {
          userDiet: diet,
          effectiveDiet,
          vegType: dish.vegType,
          relaxationAttemptBlocked: resolution.relaxationAttemptBlocked,
          reasonCode: DIETARY_REASON_CODES.NONVEG_BLOCKED_FOR_VEG,
        },
      };
    }
    if (dish.vegType === "egg") {
      return {
        allowed: false,
        code: "DIET_VIOLATION",
        category: "DIETARY",
        reason: `Dish "${dish.name}" (${dish.id}) contains egg and violates vegetarian profile.`,
        metadata: {
          userDiet: diet,
          effectiveDiet,
          vegType: dish.vegType,
          relaxationAttemptBlocked: resolution.relaxationAttemptBlocked,
          reasonCode: DIETARY_REASON_CODES.EGG_BLOCKED_FOR_VEG,
        },
      };
    }
  } else if (effectiveDiet === "eggetarian") {
    if (dish.vegType === "nonveg") {
      return {
        allowed: false,
        code: "DIET_VIOLATION",
        category: "DIETARY",
        reason: `Dish "${dish.name}" (${dish.id}) is non-veg and violates eggetarian profile (only veg and egg dishes are permitted).`,
        metadata: {
          userDiet: diet,
          effectiveDiet,
          vegType: dish.vegType,
          relaxationAttemptBlocked: resolution.relaxationAttemptBlocked,
          reasonCode: DIETARY_REASON_CODES.NONVEG_BLOCKED_FOR_EGGETARIAN,
        },
      };
    }
  }

  return {
    allowed: true,
    category: "DIETARY",
    metadata: {
      userDiet: diet,
      effectiveDiet,
      narrowedByRequest: resolution.narrowedByRequest,
      relaxationAttemptBlocked: resolution.relaxationAttemptBlocked,
      reasonCode: DIETARY_REASON_CODES.ALLOWED,
    },
  };
}

/**
 * Audits an entire cart against a user's active (or newly updated) dietary profile.
 */
export function auditCartDietaryCompatibility(
  diet: DietType,
  items: ReadonlyArray<{
    itemId?: string;
    dish: Pick<PolicyDish, "id" | "name" | "vegType" | "jainFriendly" | "allergens">;
  }>,
  options?: { requestedDiet?: DietType },
): CartDietaryAuditResult {
  const resolution = resolveEffectiveDiet(diet, options?.requestedDiet);
  const effectiveDiet = resolution.effectiveDiet ?? diet;
  const compatibleDishIds: string[] = [];
  const incompatibleItems: CartDietaryAuditResult["incompatibleItems"] = [];

  for (const entry of items) {
    const res = validateDietaryCompatibility(diet, entry.dish, options);
    if (res.allowed) {
      compatibleDishIds.push(entry.dish.id);
    } else {
      incompatibleItems.push({
        itemId: entry.itemId,
        dishId: entry.dish.id,
        dishName: entry.dish.name,
        reasonCode:
          (res.metadata?.reasonCode as DietaryReasonCode | undefined) ??
          DIETARY_REASON_CODES.DIETARY_METADATA_CONFLICT,
        reason: res.reason ?? "Dish violates dietary profile.",
      });
    }
  }

  return {
    effectiveDiet,
    allCompatible: incompatibleItems.length === 0,
    compatibleDishIds,
    incompatibleItems,
    requiresCartCleanup: incompatibleItems.length > 0,
  };
}

/**
 * Classifies which of the 4 profiles are eligible vs blocked for a single dish.
 */
export function classifyDishDietaryEligibility(
  dish: Pick<PolicyDish, "id" | "name" | "vegType" | "jainFriendly" | "allergens">,
): {
  eligibleProfiles: DietType[];
  blockedProfiles: DietType[];
  jainCertified: boolean;
} {
  const eligibleProfiles: DietType[] = [];
  const blockedProfiles: DietType[] = [];

  for (const diet of DIET_TYPES) {
    if (validateDietaryCompatibility(diet, dish).allowed) {
      eligibleProfiles.push(diet);
    } else {
      blockedProfiles.push(diet);
    }
  }

  return {
    eligibleProfiles,
    blockedProfiles,
    jainCertified: eligibleProfiles.includes("jain"),
  };
}
