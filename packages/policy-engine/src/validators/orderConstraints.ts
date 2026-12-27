import {
  CART_MAX_DISTINCT_ITEMS,
  CART_MAX_ITEM_QUANTITY,
  CART_MAX_TOTAL_UNITS,
  HIGH_VALUE_ORDER_THRESHOLD_INR,
  POLICY_ENGINE_VERSION,
  type PolicyCategory,
} from "@twiggy/contracts";
import type { OrderConstraintsInput, PolicyDecision, PolicyViolation } from "../types";
import { validateAllergens } from "./allergens";
import { validateDishAvailability, validateRestaurantAvailability } from "./availability";
import { validateBudget } from "./budget";
import { validateDietaryCompatibility } from "./dietary";

/**
 * Step 6.1 — Unified Order & Cart Constraint Validator.
 * Aggregates restaurant availability, dish availability, dietary compatibility,
 * allergen protection, quantity/item limits, price drift, and 3-tier budget rules
 * into a single deterministic PolicyDecision.
 */
export function validateOrderConstraints(
  input: OrderConstraintsInput,
  now: Date = new Date(),
): PolicyDecision {
  const violations: PolicyViolation[] = [];
  const warnings: PolicyViolation[] = [];
  const checkedRules = new Set<PolicyCategory>(["ORDER_CONSTRAINT"]);
  let requiresHighValueConfirm = false;

  // 1. Non-empty order check
  if (input.items.length === 0) {
    violations.push({
      code: "EMPTY_CART",
      category: "ORDER_CONSTRAINT",
      severity: "BLOCKING",
      reason: "Cart is empty. Add at least one dish before previewing or placing an order.",
    });
  }

  // 2. Distinct dish & total unit caps
  if (input.items.length > CART_MAX_DISTINCT_ITEMS) {
    violations.push({
      code: "VALIDATION_ERROR",
      category: "ORDER_CONSTRAINT",
      severity: "BLOCKING",
      reason: `Cart exceeds maximum limit of ${CART_MAX_DISTINCT_ITEMS} distinct dishes.`,
    });
  }

  const totalUnits = input.items.reduce((sum, it) => sum + it.quantity, 0);
  if (totalUnits > CART_MAX_TOTAL_UNITS) {
    violations.push({
      code: "VALIDATION_ERROR",
      category: "ORDER_CONSTRAINT",
      severity: "BLOCKING",
      reason: `Cart exceeds maximum limit of ${CART_MAX_TOTAL_UNITS} total units.`,
    });
  }

  // 3. Single-restaurant invariant
  const restIds = new Set(
    input.items.map((i) => i.dish.restaurantId).filter((id): id is string => Boolean(id)),
  );
  if (restIds.size > 1) {
    violations.push({
      code: "DIFFERENT_RESTAURANT_CONFLICT",
      category: "ORDER_CONSTRAINT",
      severity: "BLOCKING",
      reason: "An order may only include dishes from a single restaurant.",
      metadata: { restaurantIds: [...restIds] },
    });
  }

  // 4. Restaurant availability
  if (input.items.length > 0) {
    checkedRules.add("RESTAURANT_AVAILABILITY");
    if (!input.restaurant) {
      violations.push({
        code: "NOT_FOUND",
        category: "RESTAURANT_AVAILABILITY",
        severity: "BLOCKING",
        reason: "Associated restaurant was not found.",
      });
    } else {
      const rCheck = validateRestaurantAvailability(input.restaurant, input.evaluateScheduleAt);
      if (!rCheck.allowed && rCheck.code) {
        violations.push({
          code: rCheck.code,
          category: "RESTAURANT_AVAILABILITY",
          severity: "BLOCKING",
          reason: rCheck.reason ?? "Restaurant unavailable.",
          restaurantId: input.restaurant.id,
        });
      }
    }
  }

  // 5. Per-item availability, quantity bounds, price drift, diet & allergens
  if (input.items.length > 0) {
    checkedRules.add("DISH_AVAILABILITY");
    checkedRules.add("DIETARY");
    checkedRules.add("ALLERGEN");
  }

  for (const line of input.items) {
    if (
      !Number.isInteger(line.quantity) ||
      line.quantity < 1 ||
      line.quantity > CART_MAX_ITEM_QUANTITY
    ) {
      violations.push({
        code: "VALIDATION_ERROR",
        category: "ORDER_CONSTRAINT",
        severity: "BLOCKING",
        reason: `Quantity for "${line.dish.name}" must be between 1 and ${CART_MAX_ITEM_QUANTITY}.`,
        dishId: line.dish.id,
      });
    }

    if (
      line.snapshotUnitPrice !== undefined &&
      line.dish.price !== undefined &&
      line.snapshotUnitPrice !== line.dish.price
    ) {
      const isPlace = input.operation === "PLACE_ORDER";
      const drift: PolicyViolation = {
        code: "CART_MODIFIED_AFTER_PREVIEW",
        category: "ORDER_CONSTRAINT",
        severity: isPlace ? "BLOCKING" : "WARNING",
        reason: `Menu price of "${line.dish.name}" changed from ₹${line.snapshotUnitPrice} to ₹${line.dish.price}.`,
        dishId: line.dish.id,
      };
      if (isPlace) violations.push(drift);
      else warnings.push(drift);
    }

    const dAvail = validateDishAvailability(line.dish, {
      expectedRestaurantId: input.restaurant?.id,
      requestedQuantity: line.quantity,
    });
    if (!dAvail.allowed && dAvail.code) {
      violations.push({
        code: dAvail.code,
        category: "DISH_AVAILABILITY",
        severity: "BLOCKING",
        reason: dAvail.reason ?? "Dish unavailable.",
        dishId: line.dish.id,
      });
    }

    const dDiet = validateDietaryCompatibility(input.profile.diet, line.dish, {
      requestedDiet: input.requestedDiet,
    });
    if (!dDiet.allowed && dDiet.code) {
      violations.push({
        code: dDiet.code,
        category: "DIETARY",
        severity: "BLOCKING",
        reason: dDiet.reason ?? "Dietary violation.",
        dishId: line.dish.id,
        metadata: dDiet.metadata,
      });
    }

    const dAlg = validateAllergens(input.profile.allergens, line.dish, {
      requestedAllergens: input.requestedAllergens,
      failClosedOnMissingData: input.failClosedOnMissingAllergenData ?? true,
      failClosedOnUnverifiedEmpty: input.failClosedOnUnverifiedEmptyAllergens ?? false,
    });
    if (!dAlg.allowed && dAlg.code) {
      violations.push({
        code: dAlg.code,
        category: "ALLERGEN",
        severity: "BLOCKING",
        reason: dAlg.reason ?? "Allergen conflict.",
        dishId: line.dish.id,
        metadata: dAlg.metadata,
      });
    } else if (typeof dAlg.metadata?.unverifiedWarning === "string") {
      warnings.push({
        code: "POLICY_ALLERGEN_DATA_MISSING",
        category: "ALLERGEN",
        severity: "WARNING",
        reason: dAlg.metadata.unverifiedWarning,
        dishId: line.dish.id,
        metadata: dAlg.metadata,
      });
    }
  }

  // 6. Step 6.4 — Three-Concept Budget & Hard ₹2,000 Threshold Checks
  if (input.items.length > 0) {
    checkedRules.add("BUDGET");
    const isPreviewOrValidate =
      input.operation === "PREVIEW_ORDER" || input.operation === "VALIDATE_CART";

    // Never silently exceed an explicitly expressed requestedBudget unless caller explicitly overrides
    const enforceStrictRequestBudget =
      input.strictRequestBudget ??
      (input.requestedBudget !== undefined && !input.budgetOverrideConfirmed);

    const budget = validateBudget(input.totalInr, {
      defaultBudget: input.profile.defaultBudget,
      requestedBudget: input.requestedBudget,
      budgetOverrideConfirmed: input.budgetOverrideConfirmed,
      highValueConfirmed: isPreviewOrValidate ? true : Boolean(input.highValueConfirmed),
      strictRequestBudget: enforceStrictRequestBudget,
      strictDefaultBudget: input.strictDefaultBudget ?? false,
    });

    requiresHighValueConfirm = budget.requiresHighValueConfirm;

    if (budget.exceedsRequestedBudget) {
      const isBlockingReq = enforceStrictRequestBudget && !input.budgetOverrideConfirmed;
      const issue: PolicyViolation = {
        code: "POLICY_BUDGET_EXCEEDED",
        category: "BUDGET",
        severity: isBlockingReq ? "BLOCKING" : "WARNING",
        reason:
          budget.tiers.requestedBudget.message ??
          `Order total ₹${input.totalInr} exceeds requested budget of ₹${input.requestedBudget}.`,
        metadata: {
          concept: "REQUESTED_SESSION_BUDGET",
          totalInr: input.totalInr,
          requestedBudget: input.requestedBudget,
          overByInr: budget.overRequestedByInr,
          overrideConfirmed: Boolean(input.budgetOverrideConfirmed),
          reasonCode: budget.reasonCode,
        },
      };
      if (isBlockingReq) violations.push(issue);
      else warnings.push(issue);
    }

    if (budget.exceedsDefaultBudget) {
      const issue: PolicyViolation = {
        code: "POLICY_BUDGET_EXCEEDED",
        category: "BUDGET",
        severity: input.strictDefaultBudget ? "BLOCKING" : "WARNING",
        reason:
          budget.tiers.defaultBudget.message ??
          `Order total ₹${input.totalInr} exceeds saved default budget of ₹${input.profile.defaultBudget}.`,
        metadata: {
          concept: "DEFAULT_PROFILE_BUDGET",
          totalInr: input.totalInr,
          defaultBudget: input.profile.defaultBudget,
          overByInr: budget.overDefaultByInr,
        },
      };
      if (input.strictDefaultBudget) violations.push(issue);
      else warnings.push(issue);
    }

    if (budget.requiresHighValueConfirm) {
      if (isPreviewOrValidate) {
        warnings.push({
          code: "HIGH_VALUE_CONFIRMATION_REQUIRED",
          category: "BUDGET",
          severity: "WARNING",
          reason:
            budget.highValueConfirmationPrompt ??
            `Orders above ₹${HIGH_VALUE_ORDER_THRESHOLD_INR} require explicit renewed confirmation before placement.`,
          metadata: {
            concept: "HARD_HIGH_VALUE_THRESHOLD",
            totalInr: input.totalInr,
            threshold: HIGH_VALUE_ORDER_THRESHOLD_INR,
            overByInr: budget.tiers.highValueThreshold.overByInr,
          },
        });
      } else if (!input.highValueConfirmed) {
        violations.push({
          code: "HIGH_VALUE_CONFIRMATION_REQUIRED",
          category: "BUDGET",
          severity: "BLOCKING",
          reason: `Orders above ₹${HIGH_VALUE_ORDER_THRESHOLD_INR} require explicit renewed confirmation (highValueConfirmed: true).`,
          metadata: {
            concept: "HARD_HIGH_VALUE_THRESHOLD",
            totalInr: input.totalInr,
            threshold: HIGH_VALUE_ORDER_THRESHOLD_INR,
            overByInr: budget.tiers.highValueThreshold.overByInr,
          },
        });
      }
    }
  }

  return {
    allowed: violations.length === 0,
    requiresHighValueConfirm,
    operation: input.operation,
    policyVersion: POLICY_ENGINE_VERSION,
    evaluatedAt: now.toISOString(),
    checkedRules: [...checkedRules],
    violations,
    warnings,
  };
}
