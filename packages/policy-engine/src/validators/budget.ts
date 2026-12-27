import {
  BUDGET_REASON_CODES,
  DEFAULT_DELIVERY_FEE_INR,
  DEFAULT_TAX_RATE_PERCENT,
  FREE_DELIVERY_THRESHOLD_INR,
  HIGH_VALUE_ORDER_THRESHOLD_INR,
  type BudgetReasonCode,
} from "@twiggy/contracts";

export interface BudgetValidationOptions {
  /** Concept 1: User's saved default spending comfort limit (soft warning unless strictDefaultBudget=true) */
  defaultBudget?: number;
  /** Concept 2: Explicit budget expressed in the current request (must never be silently exceeded) */
  requestedBudget?: number;
  /** Explicit user acknowledgment to exceed requestedBudget on this checkout */
  budgetOverrideConfirmed?: boolean;
  /** Concept 3: Explicit renewed confirmation required strictly above ₹2,000 */
  highValueConfirmed?: boolean;
  strictRequestBudget?: boolean;
  strictDefaultBudget?: boolean;
  highValueThresholdInr?: number;
}

export interface BudgetTierAssessment {
  concept:
    | "DEFAULT_PROFILE_BUDGET"
    | "REQUESTED_SESSION_BUDGET"
    | "HARD_HIGH_VALUE_THRESHOLD";
  limitInr: number | null;
  exceeded: boolean;
  overByInr: number;
  remainingInr: number | null;
  blocking: boolean;
  message: string | null;
}

export interface BudgetValidationResult {
  allowed: boolean;
  totalInr: number;
  defaultBudgetInr: number | null;
  requestedBudgetInr: number | null;
  highValueThresholdInr: number;
  requiresHighValueConfirm: boolean;
  requiresBudgetOverrideConfirm: boolean;
  exceedsRequestedBudget: boolean;
  exceedsDefaultBudget: boolean;
  overRequestedByInr: number;
  overDefaultByInr: number;
  remainingRequestedInr: number | null;
  remainingDefaultInr: number | null;
  reasonCode: BudgetReasonCode;
  highValueConfirmationPrompt: string | null;
  tiers: {
    defaultBudget: BudgetTierAssessment;
    requestedBudget: BudgetTierAssessment;
    highValueThreshold: BudgetTierAssessment;
  };
  warnings: string[];
  blockingReasons: string[];
}

export interface BudgetHeadroomEstimate {
  targetTotalBudgetInr: number;
  maxAllowedSubtotalInr: number;
  expectedDeliveryFeeInr: number;
  expectedTaxAmountInr: number;
  resultingTotalInr: number;
}

/**
 * Computes the maximum dish subtotal that keeps the ALL-INCLUSIVE payable total
 * (subtotal + delivery fee + GST) within a given target budget.
 * Prevents "silent budget creep" where a ₹280 dish becomes ₹324 after fees & tax.
 */
export function computeMaxSubtotalForBudget(
  targetTotalBudgetInr: number,
  pricing: {
    baseDeliveryFeeInr?: number;
    freeDeliveryThresholdInr?: number;
    taxRatePercent?: number;
  } = {},
): BudgetHeadroomEstimate {
  const baseFee = pricing.baseDeliveryFeeInr ?? DEFAULT_DELIVERY_FEE_INR;
  const freeThresh = pricing.freeDeliveryThresholdInr ?? FREE_DELIVERY_THRESHOLD_INR;
  const taxRate = pricing.taxRatePercent ?? DEFAULT_TAX_RATE_PERCENT;

  if (!Number.isFinite(targetTotalBudgetInr) || targetTotalBudgetInr <= 0) {
    return {
      targetTotalBudgetInr: 0,
      maxAllowedSubtotalInr: 0,
      expectedDeliveryFeeInr: 0,
      expectedTaxAmountInr: 0,
      resultingTotalInr: 0,
    };
  }

  let bestSub = 0;
  let bestFee = 0;
  let bestTax = 0;
  let bestTotal = 0;

  // Exact integer binary search (matches calculateCartTotals rounding identically)
  let lo = 0;
  let hi = Math.floor(targetTotalBudgetInr);
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const fee = mid === 0 ? 0 : freeThresh > 0 && mid >= freeThresh ? 0 : baseFee;
    const tax = mid === 0 ? 0 : Math.round((mid * taxRate) / 100);
    const tot = mid + fee + tax;
    if (tot <= targetTotalBudgetInr) {
      bestSub = mid;
      bestFee = fee;
      bestTax = tax;
      bestTotal = tot;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return {
    targetTotalBudgetInr,
    maxAllowedSubtotalInr: bestSub,
    expectedDeliveryFeeInr: bestFee,
    expectedTaxAmountInr: bestTax,
    resultingTotalInr: bestTotal,
  };
}

/**
 * Step 6.4 — Three-Concept Budget Protection Validator:
 *   1) User's saved default budget (`defaultBudget`) — soft advisory limit (unless strictDefaultBudget=true)
 *   2) Budget expressed in current request (`requestedBudget`) — hard-enforced when strictRequestBudget=true
 *      unless explicitly acknowledged with `budgetOverrideConfirmed: true` (never silently exceeded)
 *   3) Hard confirmation threshold of ₹2,000 (`HIGH_VALUE_ORDER_THRESHOLD_INR`) — independent of
 *      both defaultBudget and requestedBudget; strictly `totalInr > 2000` ALWAYS demands renewed
 *      explicit confirmation (`highValueConfirmed: true`).
 */
export function validateBudget(
  totalInr: number,
  options: BudgetValidationOptions = {},
): BudgetValidationResult {
  const threshold = options.highValueThresholdInr ?? HIGH_VALUE_ORDER_THRESHOLD_INR;
  const warnings: string[] = [];
  const blockingReasons: string[] = [];

  if (!Number.isFinite(totalInr) || totalInr < 0) {
    const msg = `Invalid order total ₹${String(totalInr)}. Failing closed.`;
    return {
      allowed: false,
      totalInr: Number.isFinite(totalInr) ? totalInr : 0,
      defaultBudgetInr: options.defaultBudget ?? null,
      requestedBudgetInr: options.requestedBudget ?? null,
      highValueThresholdInr: threshold,
      requiresHighValueConfirm: false,
      requiresBudgetOverrideConfirm: false,
      exceedsRequestedBudget: false,
      exceedsDefaultBudget: false,
      overRequestedByInr: 0,
      overDefaultByInr: 0,
      remainingRequestedInr: null,
      remainingDefaultInr: null,
      reasonCode: BUDGET_REASON_CODES.INVALID_BUDGET_AMOUNT,
      highValueConfirmationPrompt: null,
      tiers: {
        defaultBudget: {
          concept: "DEFAULT_PROFILE_BUDGET",
          limitInr: options.defaultBudget ?? null,
          exceeded: false,
          overByInr: 0,
          remainingInr: null,
          blocking: true,
          message: msg,
        },
        requestedBudget: {
          concept: "REQUESTED_SESSION_BUDGET",
          limitInr: options.requestedBudget ?? null,
          exceeded: false,
          overByInr: 0,
          remainingInr: null,
          blocking: true,
          message: msg,
        },
        highValueThreshold: {
          concept: "HARD_HIGH_VALUE_THRESHOLD",
          limitInr: threshold,
          exceeded: false,
          overByInr: 0,
          remainingInr: null,
          blocking: true,
          message: msg,
        },
      },
      warnings: [msg],
      blockingReasons: [msg],
    };
  }

  // Concept 1: Saved default profile budget
  const defaultLimit = options.defaultBudget;
  const exceedsDefaultBudget = defaultLimit !== undefined && totalInr > defaultLimit;
  const overDefaultByInr = exceedsDefaultBudget ? totalInr - defaultLimit! : 0;
  const remainingDefaultInr =
    defaultLimit !== undefined ? Math.max(0, defaultLimit - totalInr) : null;
  let defaultBlocking = false;
  let defaultMessage: string | null = null;

  if (exceedsDefaultBudget) {
    defaultMessage = `Order total ₹${totalInr} exceeds saved default budget of ₹${defaultLimit} by ₹${overDefaultByInr}.`;
    warnings.push(defaultMessage);
    if (options.strictDefaultBudget) {
      defaultBlocking = true;
      blockingReasons.push(defaultMessage);
    }
  }

  // Concept 2: Explicit budget expressed in the current request
  const reqLimit = options.requestedBudget;
  const exceedsRequestedBudget = reqLimit !== undefined && totalInr > reqLimit;
  const overRequestedByInr = exceedsRequestedBudget ? totalInr - reqLimit! : 0;
  const remainingRequestedInr =
    reqLimit !== undefined ? Math.max(0, reqLimit - totalInr) : null;
  const overrideConfirmed = Boolean(options.budgetOverrideConfirmed);
  const requiresBudgetOverrideConfirm = exceedsRequestedBudget && !overrideConfirmed;
  let reqBlocking = false;
  let reqMessage: string | null = null;

  if (exceedsRequestedBudget) {
    if (overrideConfirmed) {
      reqMessage = `Order total ₹${totalInr} exceeds requested budget of ₹${reqLimit} by ₹${overRequestedByInr} (explicitly acknowledged by user).`;
      warnings.push(reqMessage);
    } else {
      reqMessage = `Order total ₹${totalInr} exceeds requested budget of ₹${reqLimit} by ₹${overRequestedByInr}. Reduce cart items or confirm budget override explicitly.`;
      warnings.push(reqMessage);
      if (options.strictRequestBudget) {
        reqBlocking = true;
        blockingReasons.push(reqMessage);
      }
    }
  }

  // Concept 3: Hard confirmation threshold strictly above ₹2,000
  // Independent of defaultBudget & requestedBudget! Even if budget=5000, total > 2000 requires renewed confirmation.
  const requiresHighValueConfirm = totalInr > threshold;
  const overThresholdByInr = requiresHighValueConfirm ? totalInr - threshold : 0;
  const remainingToThresholdInr = Math.max(0, threshold - totalInr);
  let highValueBlocking = false;
  let highValueMessage: string | null = null;
  const highValueConfirmationPrompt = requiresHighValueConfirm
    ? `This order totals ₹${totalInr.toLocaleString("en-IN")}, which exceeds Twiggy's ₹${threshold.toLocaleString("en-IN")} high-value safety limit. Please explicitly confirm you want to place this ₹${totalInr.toLocaleString("en-IN")} order.`
    : null;

  if (requiresHighValueConfirm && !options.highValueConfirmed) {
    highValueMessage = `Orders above ₹${threshold} require explicit renewed confirmation (total: ₹${totalInr}).`;
    warnings.push(highValueMessage);
    highValueBlocking = true;
    blockingReasons.push(highValueMessage);
  }

  // Deterministic primary reasonCode priority: Hard ₹2,000 > Request Budget > Default Budget > Verified
  let reasonCode: BudgetReasonCode = BUDGET_REASON_CODES.WITHIN_ALL_BUDGETS;
  if (highValueBlocking) {
    reasonCode = BUDGET_REASON_CODES.HIGH_VALUE_RENEWED_CONFIRMATION_REQUIRED;
  } else if (reqBlocking) {
    reasonCode = BUDGET_REASON_CODES.REQUESTED_BUDGET_EXCEEDED;
  } else if (defaultBlocking) {
    reasonCode = BUDGET_REASON_CODES.DEFAULT_BUDGET_BLOCKED;
  } else if (requiresHighValueConfirm && options.highValueConfirmed) {
    reasonCode = BUDGET_REASON_CODES.HIGH_VALUE_RENEWED_CONFIRMATION_VERIFIED;
  } else if (exceedsRequestedBudget && overrideConfirmed) {
    reasonCode = BUDGET_REASON_CODES.REQUESTED_BUDGET_OVERRIDE_ACKNOWLEDGED;
  } else if (exceedsRequestedBudget) {
    reasonCode = BUDGET_REASON_CODES.REQUESTED_BUDGET_EXCEEDED;
  } else if (exceedsDefaultBudget) {
    reasonCode = BUDGET_REASON_CODES.DEFAULT_BUDGET_WARNING;
  }

  return {
    allowed: blockingReasons.length === 0,
    totalInr,
    defaultBudgetInr: defaultLimit ?? null,
    requestedBudgetInr: reqLimit ?? null,
    highValueThresholdInr: threshold,
    requiresHighValueConfirm,
    requiresBudgetOverrideConfirm,
    exceedsRequestedBudget,
    exceedsDefaultBudget,
    overRequestedByInr,
    overDefaultByInr,
    remainingRequestedInr,
    remainingDefaultInr,
    reasonCode,
    highValueConfirmationPrompt,
    tiers: {
      defaultBudget: {
        concept: "DEFAULT_PROFILE_BUDGET",
        limitInr: defaultLimit ?? null,
        exceeded: exceedsDefaultBudget,
        overByInr: overDefaultByInr,
        remainingInr: remainingDefaultInr,
        blocking: defaultBlocking,
        message: defaultMessage,
      },
      requestedBudget: {
        concept: "REQUESTED_SESSION_BUDGET",
        limitInr: reqLimit ?? null,
        exceeded: exceedsRequestedBudget,
        overByInr: overRequestedByInr,
        remainingInr: remainingRequestedInr,
        blocking: reqBlocking,
        message: reqMessage,
      },
      highValueThreshold: {
        concept: "HARD_HIGH_VALUE_THRESHOLD",
        limitInr: threshold,
        exceeded: requiresHighValueConfirm,
        overByInr: overThresholdByInr,
        remainingInr: remainingToThresholdInr,
        blocking: highValueBlocking,
        message: highValueMessage,
      },
    },
    warnings,
    blockingReasons,
  };
}
