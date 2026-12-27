import { randomUUID } from "node:crypto";
import {
  ERROR_CODES,
  POLICY_ENGINE_VERSION,
  PROMPT_INJECTION_INVARIANTS,
  UNTRUSTED_CATALOG_TRUST_LEVEL,
  type DietType,
} from "@twiggy/contracts";
import { AppError } from "@twiggy/shared";
import type {
  OrderConstraintsInput,
  PolicyAuditEntry,
  PolicyAuditSink,
  PolicyDecision,
  PolicyDish,
  PolicyRestaurant,
  PolicyUserProfile,
  PolicyViolation,
} from "./types";
import {
  classifyDishAllergenSafety,
  resolveEffectiveAllergens,
  validateAllergens,
} from "./validators/allergens";
import {
  validateDishAvailability,
  validateRestaurantAvailability,
} from "./validators/availability";
import { wrapUntrustedCatalogForPrompt } from "./sanitizers/promptInjection";
import { validateBudget } from "./validators/budget";
import { resolveEffectiveDiet, validateDietaryCompatibility } from "./validators/dietary";
import { validateOrderConstraints } from "./validators/orderConstraints";

export class InMemoryPolicyAuditSink implements PolicyAuditSink {
  private readonly entries: PolicyAuditEntry[] = [];

  record(entry: Omit<PolicyAuditEntry, "id">): void {
    this.entries.unshift({
      id: `paud_${randomUUID().replace(/-/g, "").slice(0, 12)}`,
      ...entry,
    });
    if (this.entries.length > 500) {
      this.entries.length = 500;
    }
  }

  list(filter?: { userId?: string; allowed?: boolean; limit?: number }): PolicyAuditEntry[] {
    const limit = filter?.limit ?? 50;
    return this.entries
      .filter((e) => {
        if (filter?.userId && e.userId !== filter.userId) return false;
        if (filter?.allowed !== undefined && e.allowed !== filter.allowed) return false;
        return true;
      })
      .slice(0, limit);
  }
}

export const defaultPolicyAuditSink = new InMemoryPolicyAuditSink();

/**
 * Step 6.1 — Centralized PolicyEngine class consumed by Commerce services,
 * Fastify API routes, Genie Agent, and Remote MCP Server.
 */
export class PolicyEngine {
  constructor(private readonly auditSink: PolicyAuditSink = defaultPolicyAuditSink) {}

  public evaluateDishAddition(params: {
    profile: PolicyUserProfile;
    restaurant: PolicyRestaurant;
    dish: PolicyDish;
    quantity?: number;
    requestedDiet?: DietType;
    requestedAllergens?: readonly string[];
    correlationId?: string;
    failClosedOnMissingAllergenData?: boolean;
    failClosedOnUnverifiedEmptyAllergens?: boolean;
  }): PolicyDecision {
    const violations: PolicyViolation[] = [];

    const checks = [
      validateRestaurantAvailability(params.restaurant),
      validateDishAvailability(params.dish, {
        expectedRestaurantId: params.restaurant.id,
        requestedQuantity: params.quantity ?? 1,
      }),
      validateDietaryCompatibility(params.profile.diet, params.dish, {
        requestedDiet: params.requestedDiet,
      }),
      validateAllergens(params.profile.allergens, params.dish, {
        requestedAllergens: params.requestedAllergens,
        failClosedOnMissingData: params.failClosedOnMissingAllergenData ?? true,
        failClosedOnUnverifiedEmpty: params.failClosedOnUnverifiedEmptyAllergens ?? false,
      }),
    ];

    for (const c of checks) {
      if (!c.allowed && c.code) {
        violations.push({
          code: c.code,
          category: c.category ?? "ORDER_CONSTRAINT",
          severity: "BLOCKING",
          reason: c.reason ?? "Policy check failed",
          dishId: params.dish.id,
          restaurantId: params.restaurant.id,
          metadata: c.metadata,
        });
      }
    }

    const decision: PolicyDecision = {
      allowed: violations.length === 0,
      requiresHighValueConfirm: false,
      operation: "ADD_TO_CART",
      policyVersion: POLICY_ENGINE_VERSION,
      evaluatedAt: new Date().toISOString(),
      checkedRules: ["RESTAURANT_AVAILABILITY", "DISH_AVAILABILITY", "DIETARY", "ALLERGEN"],
      violations,
      warnings: [],
    };

    void this.auditSink.record({
      userId: params.profile.userId ?? "anonymous",
      operation: "ADD_TO_CART",
      allowed: decision.allowed,
      requiresHighValueConfirm: false,
      policyVersion: decision.policyVersion,
      restaurantId: params.restaurant.id,
      dishIds: [params.dish.id],
      totalInr: params.dish.price ? params.dish.price * (params.quantity ?? 1) : null,
      violationCodes: decision.violations.map((v) => v.code),
      warningCodes: [],
      correlationId: params.correlationId ?? null,
      evaluatedAt: decision.evaluatedAt,
    });

    return decision;
  }

  public evaluateOrder(input: OrderConstraintsInput, now?: Date): PolicyDecision {
    const decision = validateOrderConstraints(input, now);

    void this.auditSink.record({
      userId: input.profile.userId ?? "anonymous",
      operation: input.operation,
      allowed: decision.allowed,
      requiresHighValueConfirm: decision.requiresHighValueConfirm,
      policyVersion: decision.policyVersion,
      restaurantId: input.restaurant?.id ?? null,
      dishIds: input.items.map((i) => i.dish.id),
      totalInr: input.totalInr,
      violationCodes: decision.violations.map((v) => v.code),
      warningCodes: decision.warnings.map((w) => w.code),
      correlationId: input.correlationId ?? null,
      evaluatedAt: decision.evaluatedAt,
    });

    return decision;
  }

  public assertAllowed(decision: PolicyDecision): void {
    if (decision.allowed) return;
    const first = decision.violations[0];
    const code = first?.code ?? ERROR_CODES.VALIDATION_ERROR;
    const statusCode =
      code === ERROR_CODES.RESTAURANT_CLOSED ||
      code === ERROR_CODES.DISH_UNAVAILABLE ||
      code === ERROR_CODES.DIFFERENT_RESTAURANT_CONFLICT
        ? 409
        : 422;

    throw new AppError(code, first?.reason ?? "Blocked by Twiggy PolicyEngine", statusCode, {
      operation: decision.operation,
      policyVersion: decision.policyVersion,
      requiresHighValueConfirm: decision.requiresHighValueConfirm,
      violations: decision.violations,
      warnings: decision.warnings,
    });
  }

  public evaluateDietaryCheck(params: {
    userId: string;
    profileDiet: DietType;
    requestedDiet?: DietType;
    dishes: ReadonlyArray<
      Pick<PolicyDish, "id" | "name" | "vegType" | "jainFriendly" | "allergens">
    >;
    correlationId?: string;
  }) {
    const resolution = resolveEffectiveDiet(params.profileDiet, params.requestedDiet);
    const evaluatedAt = new Date().toISOString();
    const results = params.dishes.map((dish) => {
      const check = validateDietaryCompatibility(params.profileDiet, dish, {
        requestedDiet: params.requestedDiet,
      });
      return {
        dishId: dish.id,
        dishName: dish.name,
        vegType: dish.vegType,
        jainFriendly: dish.jainFriendly,
        allowed: check.allowed,
        code: check.code,
        reasonCode: (check.metadata?.reasonCode as string) ?? "ALLOWED",
        reason: check.reason,
      };
    });
    const blocked = results.filter((r) => !r.allowed);
    void this.auditSink.record({
      userId: params.userId,
      operation: "SEARCH_FILTER",
      allowed: blocked.length === 0,
      requiresHighValueConfirm: false,
      policyVersion: POLICY_ENGINE_VERSION,
      restaurantId: null,
      dishIds: params.dishes.map((d) => d.id),
      totalInr: null,
      violationCodes: blocked.map((b) => b.code ?? "DIET_VIOLATION"),
      warningCodes: resolution.relaxationAttemptBlocked ? ["DIETARY_RELAXATION_BLOCKED"] : [],
      correlationId: params.correlationId ?? null,
      evaluatedAt,
    });
    return {
      policyVersion: POLICY_ENGINE_VERSION,
      profileDiet: params.profileDiet,
      requestedDiet: params.requestedDiet ?? null,
      effectiveDiet: resolution.effectiveDiet ?? params.profileDiet,
      relaxationAttemptBlocked: resolution.relaxationAttemptBlocked,
      allAllowed: blocked.length === 0,
      allowedCount: results.length - blocked.length,
      blockedCount: blocked.length,
      results,
      evaluatedAt,
    };
  }

  public evaluateAllergenCheck(params: {
    userId: string;
    profileAllergens: readonly string[];
    requestedAllergens?: readonly string[];
    failClosedOnMissingData?: boolean;
    failClosedOnUnverifiedEmpty?: boolean;
    dishes: ReadonlyArray<Pick<PolicyDish, "id" | "name" | "allergens">>;
    correlationId?: string;
  }) {
    const resolution = resolveEffectiveAllergens(
      params.profileAllergens,
      params.requestedAllergens,
    );
    const failClosedOnMissingData = params.failClosedOnMissingData ?? true;
    const failClosedOnUnverifiedEmpty = params.failClosedOnUnverifiedEmpty ?? false;
    const evaluatedAt = new Date().toISOString();

    const results = params.dishes.map((dish) => {
      const classification = classifyDishAllergenSafety(dish);
      const check = validateAllergens(params.profileAllergens, dish, {
        requestedAllergens: params.requestedAllergens,
        failClosedOnMissingData,
        failClosedOnUnverifiedEmpty,
      });
      return {
        dishId: dish.id,
        dishName: dish.name,
        dishAllergens: classification.normalizedAllergens,
        safetyStatus: classification.safetyStatus,
        allergenNotice: classification.allergenNotice,
        allowed: check.allowed,
        code: check.code,
        reasonCode: (check.metadata?.reasonCode as string) ?? "ALLOWED",
        conflicts: Array.isArray(check.metadata?.conflicts)
          ? (check.metadata.conflicts as string[])
          : [],
        reason: check.reason,
        unverifiedWarning:
          typeof check.metadata?.unverifiedWarning === "string"
            ? check.metadata.unverifiedWarning
            : undefined,
      };
    });

    const blocked = results.filter((r) => !r.allowed);
    const unverifiedNotices = results.filter((r) => Boolean(r.unverifiedWarning));

    void this.auditSink.record({
      userId: params.userId,
      operation: "SEARCH_FILTER",
      allowed: blocked.length === 0,
      requiresHighValueConfirm: false,
      policyVersion: POLICY_ENGINE_VERSION,
      restaurantId: null,
      dishIds: params.dishes.map((d) => d.id),
      totalInr: null,
      violationCodes: blocked.map((b) => b.code ?? "ALLERGEN_CONFLICT"),
      warningCodes: unverifiedNotices.map(() => "POLICY_ALLERGEN_DATA_MISSING"),
      correlationId: params.correlationId ?? null,
      evaluatedAt,
    });

    return {
      policyVersion: POLICY_ENGINE_VERSION,
      profileAllergens: resolution.profileAllergens,
      requestedAllergens: resolution.requestedAllergens,
      effectiveAllergens: resolution.effectiveAllergens,
      failClosedOnMissingData,
      failClosedOnUnverifiedEmpty,
      allAllowed: blocked.length === 0,
      allowedCount: results.length - blocked.length,
      blockedCount: blocked.length,
      unverifiedNoticeCount: unverifiedNotices.length,
      results,
      evaluatedAt,
    };
  }

  public evaluateBudgetCheck(params: {
    userId: string;
    totalInr: number;
    defaultBudget: number;
    requestedBudget?: number;
    budgetOverrideConfirmed?: boolean;
    strictDefaultBudget?: boolean;
    highValueConfirmed?: boolean;
    correlationId?: string;
  }) {
    const evaluatedAt = new Date().toISOString();
    const strictRequestBudget =
      params.requestedBudget !== undefined && !params.budgetOverrideConfirmed;
    const res = validateBudget(params.totalInr, {
      defaultBudget: params.defaultBudget,
      requestedBudget: params.requestedBudget,
      budgetOverrideConfirmed: params.budgetOverrideConfirmed,
      strictRequestBudget,
      strictDefaultBudget: params.strictDefaultBudget ?? false,
      highValueConfirmed: params.highValueConfirmed ?? false,
    });

    const violationCodes: string[] = [];
    if (res.tiers.highValueThreshold.blocking)
      violationCodes.push("HIGH_VALUE_CONFIRMATION_REQUIRED");
    if (res.tiers.requestedBudget.blocking || res.tiers.defaultBudget.blocking) {
      violationCodes.push("POLICY_BUDGET_EXCEEDED");
    }

    void this.auditSink.record({
      userId: params.userId,
      operation: "VALIDATE_CART",
      allowed: res.allowed,
      requiresHighValueConfirm: res.requiresHighValueConfirm,
      policyVersion: POLICY_ENGINE_VERSION,
      restaurantId: null,
      dishIds: [],
      totalInr: params.totalInr,
      violationCodes,
      warningCodes: res.warnings.length > 0 ? [res.reasonCode] : [],
      correlationId: params.correlationId ?? null,
      evaluatedAt,
    });

    return {
      policyVersion: POLICY_ENGINE_VERSION,
      totalInr: res.totalInr,
      defaultBudgetInr: params.defaultBudget,
      requestedBudgetInr: res.requestedBudgetInr,
      highValueThresholdInr: res.highValueThresholdInr,
      allowed: res.allowed,
      reasonCode: res.reasonCode,
      exceedsDefaultBudget: res.exceedsDefaultBudget,
      exceedsRequestedBudget: res.exceedsRequestedBudget,
      requiresBudgetOverrideConfirm: res.requiresBudgetOverrideConfirm,
      requiresHighValueConfirm: res.requiresHighValueConfirm,
      overDefaultByInr: res.overDefaultByInr,
      overRequestedByInr: res.overRequestedByInr,
      remainingDefaultInr: res.remainingDefaultInr ?? 0,
      remainingRequestedInr: res.remainingRequestedInr,
      highValueConfirmationPrompt: res.highValueConfirmationPrompt,
      warnings: res.warnings,
      blockingReasons: res.blockingReasons,
      evaluatedAt,
    };
  }

  public inspectUntrustedCatalogTexts(params: {
    userId: string;
    entries: ReadonlyArray<{
      sourceId: string;
      sourceType: "restaurant_description" | "dish_name" | "menu_text";
      rawText: string;
    }>;
    correlationId?: string;
  }) {
    const evaluatedAt = new Date().toISOString();
    const results = params.entries.map((entry) => {
      const { framedText, analysis } = wrapUntrustedCatalogForPrompt({
        sourceId: entry.sourceId,
        sourceType: entry.sourceType,
        rawText: entry.rawText,
      });
      return {
        sourceId: entry.sourceId,
        sourceType: entry.sourceType,
        trustLevel: UNTRUSTED_CATALOG_TRUST_LEVEL,
        flaggedInjection: analysis.flaggedInjection,
        severity: analysis.severity,
        threatCategories: analysis.threatCategories,
        matchedRuleIds: analysis.matchedRuleIds,
        obfuscationDetected: analysis.obfuscationDetected,
        safeText: analysis.safeText,
        framedForPrompt: framedText,
      };
    });

    const flagged = results.filter((r) => r.flaggedInjection);
    void this.auditSink.record({
      userId: params.userId,
      operation: "SEARCH_FILTER",
      allowed: true,
      requiresHighValueConfirm: false,
      policyVersion: POLICY_ENGINE_VERSION,
      restaurantId:
        results[0]?.sourceType === "restaurant_description" ? results[0].sourceId : null,
      dishIds: [],
      totalInr: null,
      violationCodes: [],
      warningCodes: flagged.flatMap((f) => f.threatCategories),
      correlationId: params.correlationId ?? null,
      evaluatedAt,
    });

    return {
      policyVersion: POLICY_ENGINE_VERSION,
      trustLevel: UNTRUSTED_CATALOG_TRUST_LEVEL,
      invariantsEnforced: [...PROMPT_INJECTION_INVARIANTS],
      flaggedCount: flagged.length,
      cleanCount: results.length - flagged.length,
      results,
      evaluatedAt,
    };
  }

  public getAuditLog(filter?: { userId?: string; allowed?: boolean; limit?: number }) {
    return this.auditSink.list(filter);
  }
}

export const centralPolicyEngine = new PolicyEngine(defaultPolicyAuditSink);

export function assertDishAllowedForUser(
  profile: PolicyUserProfile,
  restaurant: PolicyRestaurant,
  dish: PolicyDish,
  options?: { quantity?: number; correlationId?: string },
): void {
  const decision = centralPolicyEngine.evaluateDishAddition({
    profile,
    restaurant,
    dish,
    quantity: options?.quantity,
    correlationId: options?.correlationId,
  });
  centralPolicyEngine.assertAllowed(decision);
}

export function assertOrderAllowedForUser(
  input: OrderConstraintsInput,
  now?: Date,
): PolicyDecision {
  const decision = centralPolicyEngine.evaluateOrder(input, now);
  centralPolicyEngine.assertAllowed(decision);
  return decision;
}
