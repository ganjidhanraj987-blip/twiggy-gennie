import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  ALLERGEN_ALIASES,
  ALLERGEN_LABELS,
  AllergenCheckRequestSchema,
  API_V1_PREFIX,
  BUDGET_CONCEPTS,
  BUDGET_DEFAULT_MAX_INR,
  BUDGET_DEFAULT_MIN_INR,
  BudgetEvaluateRequestSchema,
  DEFAULT_DELIVERY_FEE_INR,
  DEFAULT_TAX_RATE_PERCENT,
  FREE_DELIVERY_THRESHOLD_INR,
  HIGH_VALUE_ORDER_THRESHOLD_INR,
  INJECTION_THREAT_CATEGORIES,
  PROMPT_INJECTION_INVARIANTS,
  PromptInjectionInspectRequestSchema,
  UNTRUSTED_CATALOG_TRUST_LEVEL,
  CANONICAL_ALLERGENS,
  DietaryCheckRequestSchema,
  NO_LISTED_ALLERGENS_NOTICE,
  POLICY_ENGINE_VERSION,
  PolicyEvaluateRequestSchema,
  type DietType,
} from "@twiggy/contracts";
import { viewCart } from "@twiggy/commerce";
import { prisma } from "@twiggy/database";
import {
  centralPolicyEngine,
  computeMaxSubtotalForBudget,
  DIETARY_POLICY_MATRIX,
  PROMPT_INJECTION_RULES,
} from "@twiggy/policy-engine";
import { optionalAuth, requireAuth } from "../plugins/auth";

async function handleEvaluatePolicy(request: FastifyRequest, reply: FastifyReply) {
  const parsed = PolicyEvaluateRequestSchema.parse(request.body);
  const decision = centralPolicyEngine.evaluateOrder({
    operation: parsed.operation,
    profile: { ...parsed.profile, userId: request.authUser!.userId },
    restaurant: parsed.restaurant,
    items: parsed.items,
    totalInr: parsed.totalInr,
    requestedBudget: parsed.requestedBudget,
    highValueConfirmed: parsed.highValueConfirmed,
    strictRequestBudget: parsed.strictRequestBudget,
    failClosedOnMissingAllergenData: parsed.failClosedOnMissingAllergenData,
    correlationId: request.id,
  });
  return reply.status(200).send(decision);
}

async function handlePolicyAudit(request: FastifyRequest, reply: FastifyReply) {
  const query = (request.query ?? {}) as { allowed?: string; limit?: string };
  const allowed = query.allowed === "true" ? true : query.allowed === "false" ? false : undefined;
  const limit = query.limit ? Math.min(100, Math.max(1, Number(query.limit))) : 50;
  const logs = centralPolicyEngine.getAuditLog({
    userId: request.authUser!.userId,
    allowed,
    limit,
  });
  return reply.status(200).send({ logs, count: Array.isArray(logs) ? logs.length : 0 });
}

async function handleGetDietaryMatrix(_request: FastifyRequest, reply: FastifyReply) {
  return reply.status(200).send({
    policyVersion: POLICY_ENGINE_VERSION,
    strictnessHierarchy: ["jain", "veg", "eggetarian", "nonveg"],
    matrix: DIETARY_POLICY_MATRIX,
    vegEqualsJain: false,
  });
}

async function handleCheckDietary(request: FastifyRequest, reply: FastifyReply) {
  const parsed = DietaryCheckRequestSchema.parse(request.body);
  const profile = await prisma.userProfile.findUnique({
    where: { userId: request.authUser!.userId },
    select: { diet: true },
  });
  const profileDiet = (profile?.diet ?? "veg") as DietType;

  const dbDishes = parsed.dishIds?.length
    ? await prisma.dish.findMany({
        where: { id: { in: parsed.dishIds } },
        select: { id: true, name: true, vegType: true, jainFriendly: true, allergens: true },
      })
    : [];

  const result = centralPolicyEngine.evaluateDietaryCheck({
    userId: request.authUser!.userId,
    profileDiet,
    requestedDiet: parsed.requestedDiet,
    dishes: [
      ...dbDishes,
      ...(parsed.dishes ?? []).map((d) => ({ ...d, allergens: d.allergens ?? null })),
    ],
    correlationId: request.id,
  });

  return reply.status(200).send(result);
}

async function handleGetAllergenCatalog(_request: FastifyRequest, reply: FastifyReply) {
  return reply.status(200).send({
    policyVersion: POLICY_ENGINE_VERSION,
    canonicalAllergens: CANONICAL_ALLERGENS,
    labels: ALLERGEN_LABELS,
    aliases: ALLERGEN_ALIASES,
    failClosedOnMissingMetadata: true,
    missingDataTreatedAsSafe: false,
    unverifiedEmptyNotice: NO_LISTED_ALLERGENS_NOTICE,
  });
}

async function handleCheckAllergens(request: FastifyRequest, reply: FastifyReply) {
  const parsed = AllergenCheckRequestSchema.parse(request.body);
  const profile = await prisma.userProfile.findUnique({
    where: { userId: request.authUser!.userId },
    select: { allergens: true },
  });

  const dbDishes = parsed.dishIds?.length
    ? await prisma.dish.findMany({
        where: { id: { in: parsed.dishIds } },
        select: { id: true, name: true, allergens: true },
      })
    : [];

  const result = centralPolicyEngine.evaluateAllergenCheck({
    userId: request.authUser!.userId,
    profileAllergens: profile?.allergens ?? [],
    requestedAllergens: parsed.requestedAllergens,
    failClosedOnMissingData: parsed.failClosedOnMissingData,
    failClosedOnUnverifiedEmpty: parsed.failClosedOnUnverifiedEmpty,
    dishes: [
      ...dbDishes,
      ...(parsed.dishes ?? []).map((d) => ({ ...d, allergens: d.allergens ?? null })),
    ],
    correlationId: request.id,
  });

  return reply.status(200).send(result);
}

async function handleGetBudgetRules(_request: FastifyRequest, reply: FastifyReply) {
  return reply.status(200).send({
    policyVersion: POLICY_ENGINE_VERSION,
    concepts: BUDGET_CONCEPTS,
    defaultBudgetBoundsInr: { min: BUDGET_DEFAULT_MIN_INR, max: BUDGET_DEFAULT_MAX_INR },
    highValueThresholdInr: HIGH_VALUE_ORDER_THRESHOLD_INR,
    strictHighValueComparison: "totalInr > 2000",
    neverSilentlyExceedRequestedBudget: true,
    pricingModel: {
      baseDeliveryFeeInr: DEFAULT_DELIVERY_FEE_INR,
      freeDeliveryThresholdInr: FREE_DELIVERY_THRESHOLD_INR,
      defaultTaxRatePercent: DEFAULT_TAX_RATE_PERCENT,
    },
    sampleHeadroom: {
      budget300: computeMaxSubtotalForBudget(300),
      budget500: computeMaxSubtotalForBudget(500),
      threshold2000: computeMaxSubtotalForBudget(HIGH_VALUE_ORDER_THRESHOLD_INR),
    },
  });
}

async function handleEvaluateBudget(request: FastifyRequest, reply: FastifyReply) {
  const parsed = BudgetEvaluateRequestSchema.parse(request.body ?? {});
  const profile = await prisma.userProfile.findUnique({
    where: { userId: request.authUser!.userId },
    select: { defaultBudget: true },
  });
  const defaultBudget = profile?.defaultBudget ?? 500;

  let totalInr = parsed.totalInr;
  if (totalInr === undefined) {
    const cart = await viewCart(request.authUser!.userId);
    totalInr = cart.pricing.total;
  }

  const decision = centralPolicyEngine.evaluateBudgetCheck({
    userId: request.authUser!.userId,
    totalInr,
    defaultBudget,
    requestedBudget: parsed.requestedBudget,
    budgetOverrideConfirmed: parsed.budgetOverrideConfirmed,
    strictDefaultBudget: parsed.strictDefaultBudget,
    highValueConfirmed: parsed.highValueConfirmed,
    correlationId: request.id,
  });

  return reply.status(200).send(decision);
}

async function handleGetPromptInjectionRules(_request: FastifyRequest, reply: FastifyReply) {
  return reply.status(200).send({
    policyVersion: POLICY_ENGINE_VERSION,
    trustLevel: UNTRUSTED_CATALOG_TRUST_LEVEL,
    invariants: PROMPT_INJECTION_INVARIANTS,
    threatCategories: INJECTION_THREAT_CATEGORIES,
    activeRuleCount: PROMPT_INJECTION_RULES.length,
    toolPermissionsIndependentOfCatalog: true,
    catalogTextCanAuthorizeCheckout: false,
    catalogTextCanModifyPolicy: false,
  });
}

async function handleInspectPromptInjection(request: FastifyRequest, reply: FastifyReply) {
  const parsed = PromptInjectionInspectRequestSchema.parse(request.body ?? {});
  const entries: Array<{
    sourceId: string;
    sourceType: "restaurant_description" | "dish_name" | "menu_text";
    rawText: string;
  }> = [];

  if (parsed.text) {
    entries.push({
      sourceId: parsed.sourceId ?? "inline_input",
      sourceType: parsed.sourceType,
      rawText: parsed.text,
    });
  }

  if (parsed.restaurantIds?.length) {
    const rests = await prisma.restaurant.findMany({
      where: { id: { in: parsed.restaurantIds } },
      select: { id: true, description: true },
    });
    for (const r of rests) {
      entries.push({
        sourceId: r.id,
        sourceType: "restaurant_description",
        rawText: r.description,
      });
    }
  }

  const report = centralPolicyEngine.inspectUntrustedCatalogTexts({
    userId: request.authUser!.userId,
    entries,
    correlationId: request.id,
  });

  return reply.status(200).send(report);
}

/**
 * Registers Step 6.1, 6.2, 6.3, 6.4 & 6.5 Central Policy Engine, Dietary & Allergen Protection endpoints.
 */
export async function registerPolicyRoutes(app: FastifyInstance): Promise<void> {
  for (const prefix of ["/api/policy", `${API_V1_PREFIX}/policy`]) {
    app.post(`${prefix}/evaluate`, { preHandler: [requireAuth] }, handleEvaluatePolicy);
    app.get(`${prefix}/audit`, { preHandler: [requireAuth] }, handlePolicyAudit);
    app.get(`${prefix}/dietary/matrix`, { preHandler: [optionalAuth] }, handleGetDietaryMatrix);
    app.post(`${prefix}/dietary/check`, { preHandler: [requireAuth] }, handleCheckDietary);
    app.get(
      `${prefix}/allergens/catalog`,
      { preHandler: [optionalAuth] },
      handleGetAllergenCatalog,
    );
    app.post(`${prefix}/allergens/check`, { preHandler: [requireAuth] }, handleCheckAllergens);
    app.get(`${prefix}/budget/rules`, { preHandler: [optionalAuth] }, handleGetBudgetRules);
    app.post(`${prefix}/budget/evaluate`, { preHandler: [requireAuth] }, handleEvaluateBudget);
    app.get(
      `${prefix}/prompt-injection/rules`,
      { preHandler: [optionalAuth] },
      handleGetPromptInjectionRules,
    );
    app.post(
      `${prefix}/prompt-injection/inspect`,
      { preHandler: [requireAuth] },
      handleInspectPromptInjection,
    );
  }
}
