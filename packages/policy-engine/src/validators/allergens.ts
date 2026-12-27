import {
  ALLERGEN_REASON_CODES,
  NO_LISTED_ALLERGENS_NOTICE,
  type AllergenReasonCode,
  type AllergenSafetyStatus,
} from "@twiggy/contracts";
import { normalizeAllergens } from "@twiggy/shared";
import type { PolicyCheckResult, PolicyDish } from "../types";

export interface ValidateAllergensOptions {
  /**
   * Additional per-request allergens (e.g. from natural language "no peanuts").
   * Always combined via additive union (profile ∪ request) so saved profile allergens
   * can NEVER be relaxed or dropped.
   */
  requestedAllergens?: readonly string[];
  /**
   * When true (default), null/undefined/non-array allergen fields fail closed for users
   * with declared restricted allergens — missing metadata is NEVER proof of safety.
   */
  failClosedOnMissingData?: boolean;
  /**
   * When true, even dishes with an empty array (`allergens: []`) fail closed for allergic
   * users unless explicitly verified allergen-free (`allergenDataVerified === true`).
   * Default false: allows with an explicit unverified notice (never claims "allergen-free").
   */
  failClosedOnUnverifiedEmpty?: boolean;
  /** Optional attestation when a dataset/restaurant has verified lab/kitchen certification. */
  allergenDataVerified?: boolean;
}

export interface EffectiveAllergensResolution {
  profileAllergens: string[];
  requestedAllergens: string[];
  effectiveAllergens: string[];
  addedByRequest: string[];
}

export interface DishAllergenClassification {
  safetyStatus: AllergenSafetyStatus;
  normalizedAllergens: string[] | null;
  hasListedAllergens: boolean;
  allergenNotice: string;
}

export interface CartAllergenAuditResult {
  effectiveAllergens: string[];
  allSafe: boolean;
  safeDishIds: string[];
  unverifiedDishIds: string[];
  conflictingItems: Array<{
    itemId?: string;
    dishId: string;
    dishName: string;
    code: "ALLERGEN_CONFLICT" | "POLICY_ALLERGEN_DATA_MISSING";
    reasonCode: AllergenReasonCode;
    conflicts: string[];
    reason: string;
  }>;
  requiresCartCleanup: boolean;
}

/**
 * Monotonic additive union of saved profile allergens and request-level allergens.
 * A request parameter or LLM tool call may ADD allergens to avoid, but can NEVER
 * remove or weaken allergens declared in the user's saved safety profile.
 */
export function resolveEffectiveAllergens(
  profileAllergens: readonly string[] | undefined,
  requestedAllergens: readonly string[] | undefined,
): EffectiveAllergensResolution {
  const normProfile = normalizeAllergens(profileAllergens ?? []);
  const normRequested = normalizeAllergens(requestedAllergens ?? []);
  const profileSet = new Set(normProfile);
  const effectiveAllergens = normalizeAllergens([...normProfile, ...normRequested]);
  const addedByRequest = normRequested.filter((a) => !profileSet.has(a));

  return {
    profileAllergens: normProfile,
    requestedAllergens: normRequested,
    effectiveAllergens,
    addedByRequest,
  };
}

/**
 * Grounded 3-state allergen metadata classifier.
 * Never claims a dish is "allergen-free" when dataset simply lists `[]`.
 */
export function classifyDishAllergenSafety(
  dish: Pick<PolicyDish, "allergens">,
): DishAllergenClassification {
  if (dish.allergens === null || dish.allergens === undefined || !Array.isArray(dish.allergens)) {
    return {
      safetyStatus: "METADATA_MISSING",
      normalizedAllergens: null,
      hasListedAllergens: false,
      allergenNotice: "Allergen metadata missing — cannot verify safety",
    };
  }

  const normalizedAllergens = normalizeAllergens(dish.allergens);
  if (normalizedAllergens.length > 0) {
    return {
      safetyStatus: "CONTAINS_LISTED_ALLERGENS",
      normalizedAllergens,
      hasListedAllergens: true,
      allergenNotice: `Contains: ${normalizedAllergens.join(", ")}`,
    };
  }

  return {
    safetyStatus: "NO_LISTED_ALLERGENS_UNVERIFIED",
    normalizedAllergens: [],
    hasListedAllergens: false,
    allergenNotice: NO_LISTED_ALLERGENS_NOTICE,
  };
}

/**
 * Step 6.3 — Strict Fail-Closed Allergen Validator.
 *
 * Guarantees:
 *  1. Normalizes user & dish allergens across canonical names + Indian/Hinglish aliases.
 *  2. Enforces monotonic additive union (saved profile allergens cannot be bypassed).
 *  3. Fails closed (`POLICY_ALLERGEN_DATA_MISSING`) when `allergens` is null/undefined/invalid.
 *  4. Rejects single & multi-allergen conflicts with explicit `ALLERGEN_CONFLICT` metadata.
 *  5. Never treats `allergens: []` as proof of allergen-free status: emits an explicit
 *     unverified warning (or fails closed when `failClosedOnUnverifiedEmpty` is enabled).
 */
export function validateAllergens(
  userAllergens: readonly string[],
  dish: Pick<PolicyDish, "id" | "name" | "allergens">,
  options: ValidateAllergensOptions = {},
): PolicyCheckResult {
  const resolution = resolveEffectiveAllergens(userAllergens, options.requestedAllergens);
  const blocked = resolution.effectiveAllergens;
  const classification = classifyDishAllergenSafety(dish);

  if (blocked.length === 0) {
    return {
      allowed: true,
      category: "ALLERGEN",
      metadata: {
        userAllergens: [],
        dishAllergens: classification.normalizedAllergens,
        safetyStatus: classification.safetyStatus,
        allergenNotice: classification.allergenNotice,
        reasonCode: ALLERGEN_REASON_CODES.ALLOWED,
      },
    };
  }

  const failClosedMissing = options.failClosedOnMissingData ?? true;
  if (classification.safetyStatus === "METADATA_MISSING") {
    if (failClosedMissing) {
      return {
        allowed: false,
        code: "POLICY_ALLERGEN_DATA_MISSING",
        category: "ALLERGEN",
        reason: `Allergen metadata is missing for "${dish.name}" (${dish.id}); cannot verify safety for restricted allergen(s): ${blocked.join(", ")}.`,
        metadata: {
          userAllergens: blocked,
          dishAllergens: null,
          allergenDataMissing: true,
          safetyStatus: classification.safetyStatus,
          allergenNotice: classification.allergenNotice,
          reasonCode: ALLERGEN_REASON_CODES.ALLERGEN_METADATA_MISSING,
        },
      };
    }
    return {
      allowed: true,
      category: "ALLERGEN",
      metadata: {
        userAllergens: blocked,
        dishAllergens: null,
        allergenDataMissing: true,
        safetyStatus: classification.safetyStatus,
        allergenNotice: classification.allergenNotice,
        unverifiedWarning: `Allergen metadata missing for "${dish.name}" (${dish.id}).`,
        reasonCode: ALLERGEN_REASON_CODES.ALLOWED_WITH_UNVERIFIED_NOTICE,
      },
    };
  }

  const blockedSet = new Set(blocked);
  const dishAllergens = classification.normalizedAllergens ?? [];
  const conflicts = dishAllergens.filter((a) => blockedSet.has(a));

  if (conflicts.length > 0) {
    const reasonCode: AllergenReasonCode =
      conflicts.length > 1
        ? ALLERGEN_REASON_CODES.MULTI_ALLERGEN_CONFLICT
        : ALLERGEN_REASON_CODES.KNOWN_ALLERGEN_CONFLICT;
    return {
      allowed: false,
      code: "ALLERGEN_CONFLICT",
      category: "ALLERGEN",
      reason: `Dish "${dish.name}" (${dish.id}) contains blocked allergen(s): ${conflicts.join(", ")}.`,
      metadata: {
        conflicts,
        conflictCount: conflicts.length,
        dishAllergens,
        userAllergens: blocked,
        safetyStatus: classification.safetyStatus,
        allergenNotice: classification.allergenNotice,
        reasonCode,
      },
    };
  }

  // Dish has `allergens: []` — never treat absence of listed allergens as certified allergen-free!
  if (
    classification.safetyStatus === "NO_LISTED_ALLERGENS_UNVERIFIED" &&
    !options.allergenDataVerified
  ) {
    if (options.failClosedOnUnverifiedEmpty) {
      return {
        allowed: false,
        code: "POLICY_ALLERGEN_DATA_MISSING",
        category: "ALLERGEN",
        reason: `Dish "${dish.name}" (${dish.id}) has no listed allergen certification in dataset and is blocked in strict unverified-allergen mode for: ${blocked.join(", ")}.`,
        metadata: {
          userAllergens: blocked,
          dishAllergens: [],
          allergenDataMissing: true,
          unverifiedEmpty: true,
          safetyStatus: classification.safetyStatus,
          allergenNotice: classification.allergenNotice,
          reasonCode: ALLERGEN_REASON_CODES.ALLERGEN_UNVERIFIED_FAIL_CLOSED,
        },
      };
    }

    return {
      allowed: true,
      category: "ALLERGEN",
      metadata: {
        userAllergens: blocked,
        dishAllergens: [],
        unverifiedEmpty: true,
        safetyStatus: classification.safetyStatus,
        allergenNotice: classification.allergenNotice,
        unverifiedWarning: `"${dish.name}" (${dish.id}) has no listed allergens in the dataset, which does not certify it is allergen-free (watching: ${blocked.join(", ")}).`,
        reasonCode: ALLERGEN_REASON_CODES.ALLOWED_WITH_UNVERIFIED_NOTICE,
      },
    };
  }

  return {
    allowed: true,
    category: "ALLERGEN",
    metadata: {
      userAllergens: blocked,
      dishAllergens,
      safetyStatus: classification.safetyStatus,
      allergenNotice: classification.allergenNotice,
      reasonCode: ALLERGEN_REASON_CODES.ALLOWED,
    },
  };
}

/**
 * Audits all items in a cart against the user's active allergen restrictions
 * (profile allergens ∪ requestedAllergens). Used during checkout revalidation
 * and cart conflict pruning after profile updates.
 */
export function auditCartAllergenCompatibility(
  userAllergens: readonly string[],
  items: ReadonlyArray<{
    itemId?: string;
    dish: Pick<PolicyDish, "id" | "name" | "allergens">;
  }>,
  options: ValidateAllergensOptions = {},
): CartAllergenAuditResult {
  const resolution = resolveEffectiveAllergens(userAllergens, options.requestedAllergens);
  const safeDishIds: string[] = [];
  const unverifiedDishIds: string[] = [];
  const conflictingItems: CartAllergenAuditResult["conflictingItems"] = [];

  for (const entry of items) {
    const res = validateAllergens(userAllergens, entry.dish, options);
    if (res.allowed) {
      safeDishIds.push(entry.dish.id);
      if (res.metadata?.unverifiedEmpty === true) {
        unverifiedDishIds.push(entry.dish.id);
      }
    } else {
      conflictingItems.push({
        itemId: entry.itemId,
        dishId: entry.dish.id,
        dishName: entry.dish.name,
        code:
          res.code === "POLICY_ALLERGEN_DATA_MISSING"
            ? "POLICY_ALLERGEN_DATA_MISSING"
            : "ALLERGEN_CONFLICT",
        reasonCode:
          (res.metadata?.reasonCode as AllergenReasonCode | undefined) ??
          ALLERGEN_REASON_CODES.KNOWN_ALLERGEN_CONFLICT,
        conflicts: Array.isArray(res.metadata?.conflicts)
          ? (res.metadata.conflicts as string[])
          : [],
        reason: res.reason ?? "Dish violates allergen safety policy.",
      });
    }
  }

  return {
    effectiveAllergens: resolution.effectiveAllergens,
    allSafe: conflictingItems.length === 0,
    safeDishIds,
    unverifiedDishIds,
    conflictingItems,
    requiresCartCleanup: conflictingItems.length > 0,
  };
}
