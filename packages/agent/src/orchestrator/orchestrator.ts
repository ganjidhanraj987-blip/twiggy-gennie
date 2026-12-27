import {
  PROMPT_INJECTION_INVARIANTS,
  type CartView,
  type GenieArchitectureSpecResponse,
  type GenieComponentTraceEntry,
  type GenieDecisionMode,
  type GenieOrchestrateResponse,
  type GenieRecommendationCard,
  type GenieToolTraceEntry,
  type OrderApprovalPacket,
  type OrderPreviewView,
  type OrderView,
} from "@twiggy/contracts";
import { orchestrateCartAction } from "./cartOrchestrator";
import { evaluateClarificationNeed } from "./clarificationEngine";
import { coordinateConfirmation } from "./confirmationManager";
import { extractOrderConstraints } from "./constraintExtractor";
import { orchestrateDiscovery } from "./discoveryOrchestrator";
import { interpretUserIntent } from "./intentInterpreter";
import {
  createInitialConversationState,
  resolveMultiTurnContext,
  updateConversationState,
} from "./multiTurnContext";
import { planRecommendations } from "./recommendationPlanner";
import { assistOrderTracking } from "./trackingAssistant";
import { detectUsualOrderIntent, formatUsualOrderAssistantReply } from "./usualOrderMemory";
import type { GenieTurnInput } from "./types";

export const GENIE_ARCHITECTURE_SPEC: GenieArchitectureSpecResponse = {
  architecturePattern: "single-orchestrated-agent-with-7-specialized-functions",
  separateAutonomousAgentsRequired: false,
  singleCommerceSourceOfTruth: true,
  components: [
    {
      order: 1,
      id: "intent_interpreter",
      name: "Intent Interpreter",
      responsibility: "Understand the user request, detect ambiguity & explicit approval signals",
      modulePath: "packages/agent/src/orchestrator/intentInterpreter.ts",
      backedByTools: [],
    },
    {
      order: 2,
      id: "constraint_extractor",
      name: "Constraint Extractor",
      responsibility:
        "Identify dietary, allergen, budget headroom, ETA & spice limits monotonically",
      modulePath: "packages/agent/src/orchestrator/constraintExtractor.ts",
      backedByTools: [],
    },
    {
      order: 3,
      id: "discovery_orchestrator",
      name: "Discovery Orchestrator",
      responsibility:
        "Search open, policy-eligible restaurants & menus through shared @twiggy/commerce",
      modulePath: "packages/agent/src/orchestrator/discoveryOrchestrator.ts",
      backedByTools: ["search_restaurants", "get_menu"],
    },
    {
      order: 4,
      id: "recommendation_planner",
      name: "Recommendation Planner",
      responsibility:
        "Rank valid options by rating, all-inclusive budget fit, ETA, spice & Jain match",
      modulePath: "packages/agent/src/orchestrator/recommendationPlanner.ts",
      backedByTools: ["search_restaurants", "get_menu"],
    },
    {
      order: 5,
      id: "cart_orchestrator",
      name: "Cart Orchestrator",
      responsibility:
        "Manage policy-validated cart additions, quantity updates, removals & live views",
      modulePath: "packages/agent/src/orchestrator/cartOrchestrator.ts",
      backedByTools: ["add_to_cart", "view_cart"],
    },
    {
      order: 6,
      id: "confirmation_manager",
      name: "Confirmation Manager",
      responsibility:
        "Coordinate preview_order, itemized approval & renewed >₹2,000 place_order gate",
      modulePath: "packages/agent/src/orchestrator/confirmationManager.ts",
      backedByTools: ["preview_order", "place_order"],
    },
    {
      order: 7,
      id: "tracking_assistant",
      name: "Tracking Assistant",
      responsibility:
        "Report deterministic 5-stage order status, ETA countdown & eligible cancellations",
      modulePath: "packages/agent/src/orchestrator/trackingAssistant.ts",
      backedByTools: ["track_order", "cancel_order"],
    },
  ],
  askVsActRules: [
    "Act immediately when intent and safety constraints are actionable — never ask redundant questions.",
    "Ask exactly ONE focused clarification question when critical food intent or orderId is missing.",
    "Never place an order without first running preview_order and receiving explicit user approval.",
    "Always require renewed explicit confirmation (highValueConfirmed: true) when payable total > ₹2,000.",
  ],
  safetyInvariants: [...PROMPT_INJECTION_INVARIANTS],
};

export function getGenieArchitectureSpec(): GenieArchitectureSpecResponse {
  return GENIE_ARCHITECTURE_SPEC;
}

/**
 * Step 8.2 & 8.4 — Single Orchestrated Multi-Turn Genie Agent executing all 7 logical
 * responsibilities with stateful cross-turn memory (`GenieConversationState`).
 */
export async function runGenieTurn(input: GenieTurnInput): Promise<GenieOrchestrateResponse> {
  const startedAt = Date.now();
  const componentTrace: GenieComponentTraceEntry[] = [];
  const toolTraces: GenieToolTraceEntry[] = [];

  const prevState =
    input.conversationState ?? createInitialConversationState(input.conversationId ?? null);
  const effectivePendingConfId =
    input.pendingConfirmationId ?? prevState.pendingConfirmationId ?? undefined;
  const effectivePendingHV =
    input.pendingRequiresHighValueConfirm ?? prevState.pendingRequiresHighValueConfirm;
  const effectiveActiveOrderId = input.activeOrderId ?? prevState.activeOrderId ?? undefined;
  const effectiveLastDishId =
    input.lastRecommendedDishId ?? prevState.lastFocusedDishId ?? undefined;

  // ── 1. Intent Interpreter ──────────────────────────────────────────────────
  const t1 = Date.now();
  const interpretation = interpretUserIntent({
    message: input.message,
    history: input.history,
    pendingConfirmationId: effectivePendingConfId,
    pendingRequiresHighValueConfirm: effectivePendingHV,
    activeOrderId: effectiveActiveOrderId,
    hasActiveCartItem: prevState.activeCartItems.length > 0,
    lastRecommendedDishId: effectiveLastDishId,
    profileDiet: input.profile.diet,
  });
  componentTrace.push({
    component: "intent_interpreter",
    status: "EXECUTED",
    durationMs: Math.max(0, Date.now() - t1),
    summary: `Classified intent="${interpretation.intent}" (mode=${interpretation.decisionMode}, confidence=${interpretation.confidence})`,
  });

  // ── 2. Constraint Extractor + Step 8.4 Multi-Turn Reference Resolver ───────
  const t2 = Date.now();
  const rawConstraints = extractOrderConstraints(input.message, input.profile);
  const { resolution, mergedConstraints: constraints } = resolveMultiTurnContext({
    message: input.message,
    currentConstraints: rawConstraints,
    state: prevState,
    history: input.history,
    explicitActiveOrderId: effectiveActiveOrderId,
    explicitLastRecommendedDishId: effectiveLastDishId,
  });
  componentTrace.push({
    component: "constraint_extractor",
    status: "EXECUTED",
    durationMs: Math.max(0, Date.now() - t2),
    summary: `followUp=${resolution.followUpType}, city=${constraints.city}, effectiveDiet=${constraints.effectiveDiet}, allergens=[${constraints.effectiveAllergens.join(",")}], reqBudget=${constraints.requestedBudgetInr ?? "none"}`,
  });

  // ── Step 8.5: Precision Ask-vs-Act Clarification Engine ────────────────────
  const clarificationDecision = evaluateClarificationNeed({
    message: input.message,
    profile: input.profile,
    interpretation,
    constraints,
    state: prevState,
  });

  let decisionMode: GenieDecisionMode = clarificationDecision.shouldAsk
    ? "ASK_CLARIFICATION"
    : interpretation.decisionMode;
  let recommendations: GenieRecommendationCard[] = [];
  let cartView: CartView | null = null;
  let previewView: OrderPreviewView | null = null;
  let approvalPacket: OrderApprovalPacket | null = null;
  let orderView: OrderView | null = null;
  let orderResultPayload: Record<string, unknown> | null = null;
  let assistantMessage = "";
  const clarificationQuestion: string | null =
    clarificationDecision.question ?? interpretation.clarificationQuestion;

  // Short-circuit: Ask at most 1 crisp clarification question (0 mutating tool calls)
  if (clarificationDecision.shouldAsk || interpretation.decisionMode === "ASK_CLARIFICATION") {
    decisionMode = "ASK_CLARIFICATION";
    assistantMessage =
      clarificationQuestion ??
      "Could you share a bit more detail about what you would like to order?";
  } else if (interpretation.intent === "help") {
    assistantMessage = `Hi! I'm Twiggy Genie. I protect your ${constraints.effectiveDiet} profile${constraints.effectiveAllergens.length > 0 ? ` (avoiding ${constraints.effectiveAllergens.join(", ")})` : ""} in ${constraints.city}. Tell me what you're craving, your budget, or an order ID to track!`;
  } else if (detectUsualOrderIntent(input.message).isUsualOrderRequest && input.usualOrderLookup) {
    decisionMode = "DIRECT_RESPONSE";
    assistantMessage = formatUsualOrderAssistantReply(input.usualOrderLookup);
  } else if (
    resolution.followUpType === "TRACK_ACTIVE_ORDER" ||
    interpretation.intent === "track_order" ||
    interpretation.intent === "cancel_order"
  ) {
    // ── 7. Tracking Assistant ("Track my order") ─────────────────────────────
    const t7 = Date.now();
    const resolvedInterp = {
      ...interpretation,
      targetOrderId: interpretation.targetOrderId ?? resolution.resolvedOrderId,
    };
    const trackRes = await assistOrderTracking({
      userId: input.userId,
      interpretation: resolvedInterp,
      correlationId: input.correlationId,
      deps: input.deps,
      toolTraces,
    });
    componentTrace.push({
      component: "tracking_assistant",
      status: trackRes.errorCode ? "BLOCKED" : "EXECUTED",
      durationMs: Math.max(0, Date.now() - t7),
      summary: trackRes.errorCode ? `Blocked (${trackRes.errorCode})` : trackRes.summaryText,
    });
    if (trackRes.order) {
      orderView = trackRes.order;
      orderResultPayload = {
        ...(trackRes.order as unknown as Record<string, unknown>),
        ...(trackRes.lifecycle ? { lifecycle: trackRes.lifecycle } : {}),
      };
    }
    assistantMessage = trackRes.summaryText;
  } else if (
    interpretation.intent === "preview_order" ||
    interpretation.intent === "confirm_order"
  ) {
    // ── 6. Confirmation Manager ──────────────────────────────────────────────
    const t6 = Date.now();
    const confRes = await coordinateConfirmation({
      userId: input.userId,
      profile: input.profile,
      userMessage: input.message,
      interpretation,
      constraints,
      pendingConfirmationId: effectivePendingConfId,
      pendingRequiresHighValueConfirm: effectivePendingHV,
      correlationId: input.correlationId,
      deps: input.deps,
      toolTraces,
    });
    decisionMode = confRes.decisionMode;
    componentTrace.push({
      component: "confirmation_manager",
      status: confRes.errorCode ? "BLOCKED" : "EXECUTED",
      durationMs: Math.max(0, Date.now() - t6),
      summary: confRes.errorCode
        ? `Gate active (${confRes.errorCode})`
        : confRes.order
          ? `Placed order ${confRes.order.id}`
          : `Issued confirmationId ${confRes.preview?.confirmationId ?? "none"}`,
    });
    if (confRes.preview) previewView = confRes.preview;
    if (confRes.approvalPacket) approvalPacket = confRes.approvalPacket;
    if (confRes.order) {
      orderView = confRes.order;
      orderResultPayload = confRes.order as unknown as Record<string, unknown>;
    }
    assistantMessage = confRes.summaryText;
  } else if (resolution.followUpType === "REVALIDATE_BUDGET") {
    // ── Step 8.4 Pattern 6: "Keep it under ₹300" -> Revalidate Cart Total ────
    const t5 = Date.now();
    const cartRes = await orchestrateCartAction({
      userId: input.userId,
      interpretation: { ...interpretation, intent: "view_cart" },
      constraints,
      correlationId: input.correlationId,
      deps: input.deps,
      toolTraces,
    });
    cartView = cartRes.cart;
    const cap = constraints.requestedBudgetInr ?? constraints.defaultBudgetInr;
    const overBudget = Boolean(cartView && cartView.pricing.total > cap);
    componentTrace.push({
      component: "cart_orchestrator",
      status: overBudget ? "BLOCKED" : "EXECUTED",
      durationMs: Math.max(0, Date.now() - t5),
      summary: cartView
        ? `Revalidated cart total ₹${cartView.pricing.total} against ₹${cap} cap (${overBudget ? "EXCEEDS" : "WITHIN"})`
        : "Cart empty",
    });

    if (!cartView || cartView.items.length === 0) {
      assistantMessage = `Your cart is empty. I'll keep all recommendations within ₹${cap} all-inclusive.`;
    } else if (overBudget) {
      const overBy = cartView.pricing.total - cap;
      // Also discover cheaper budget-fitting alternatives
      const t3 = Date.now();
      const disc = await orchestrateDiscovery({
        userId: input.userId,
        constraints,
        excludedRestaurantIds: resolution.excludedRestaurantIds,
        excludedDishKeywords: resolution.excludedDishKeywords,
        deps: input.deps,
        toolTraces,
      });
      componentTrace.push({
        component: "discovery_orchestrator",
        status: "EXECUTED",
        durationMs: Math.max(0, Date.now() - t3),
        summary: `Searched budget-fitting options under ₹${cap}`,
      });
      const t4 = Date.now();
      recommendations = planRecommendations({
        restaurants: disc.restaurants,
        constraints,
        maxResults: 3,
        preferenceMemory: input.preferenceMemory,
      });
      componentTrace.push({
        component: "recommendation_planner",
        status: "EXECUTED",
        durationMs: Math.max(0, Date.now() - t4),
        summary: `Ranked ${recommendations.length} budget-friendly replacement(s)`,
      });
      assistantMessage = `Your current cart total is ₹${cartView.pricing.total}, which exceeds ₹${cap} by ₹${overBy}. You can trim a quantity or switch to one of the cheaper options under ₹${cap}.`;
    } else {
      assistantMessage = `Great news — your cart total is ₹${cartView.pricing.total}, which fits cleanly under your ₹${cap} budget!`;
    }
  } else if (
    resolution.followUpType === "UPDATE_QUANTITY" ||
    resolution.followUpType === "REMOVE_CATEGORY_OR_DISH" ||
    interpretation.intent === "view_cart"
  ) {
    // ── Step 8.4 Patterns 1 & 2: "Make it two" / "Remove the starter" ────────
    const targetDishId = resolution.resolvedTargetDishId ?? effectiveLastDishId ?? null;
    const adjustedConstraints =
      resolution.resolvedQuantity !== null
        ? { ...constraints, quantity: resolution.resolvedQuantity }
        : constraints;
    const adjustedInterp =
      resolution.followUpType === "REMOVE_CATEGORY_OR_DISH"
        ? { ...interpretation, intent: "modify_cart" as const, cartMutationKind: "remove" as const }
        : resolution.followUpType === "UPDATE_QUANTITY"
          ? {
              ...interpretation,
              intent: "modify_cart" as const,
              cartMutationKind: "set_quantity" as const,
            }
          : interpretation;

    const t5 = Date.now();
    const cartRes = await orchestrateCartAction({
      userId: input.userId,
      interpretation: adjustedInterp,
      constraints: adjustedConstraints,
      targetDishId,
      correlationId: input.correlationId,
      deps: input.deps,
      toolTraces,
    });
    cartView = cartRes.cart;
    componentTrace.push({
      component: "cart_orchestrator",
      status: cartRes.actionTaken === "blocked" ? "BLOCKED" : "EXECUTED",
      durationMs: Math.max(0, Date.now() - t5),
      summary:
        cartRes.actionTaken === "blocked"
          ? `Blocked (${cartRes.policyErrorCode})`
          : `${resolution.explanation} (cart ${cartRes.actionTaken})`,
    });

    if (cartView) {
      if (cartRes.actionTaken === "removed") {
        assistantMessage = `Removed ${resolution.resolvedTargetDishName ?? "the item"} from your cart.${cartView.items.length > 0 ? ` Remaining cart total: ₹${cartView.pricing.total}.` : " Your cart is now empty."}`;
      } else if (cartRes.actionTaken === "set") {
        assistantMessage = `Updated ${resolution.resolvedTargetDishName ?? "your item"} to quantity ${adjustedConstraints.quantity}. New cart total: ₹${cartView.pricing.total}.`;
      } else {
        assistantMessage =
          cartView.items.length === 0
            ? "Your cart is currently empty."
            : `Your cart has ${cartView.totalUnits} item(s) from ${cartView.restaurant?.name ?? "restaurant"} totaling ₹${cartView.pricing.total}.`;
      }
    } else {
      assistantMessage =
        cartRes.policyErrorMessage ??
        "I couldn't find that item in your cart. Tell me which dish you'd like to modify.";
    }
  } else {
    // ── Step 8.4 Patterns 3, 4 & 5 + Standard Discovery / Order ──────────────
    // ("Replace paneer", "Something less spicy", "Find another restaurant", or new order)
    const t3 = Date.now();
    const discRes = await orchestrateDiscovery({
      userId: input.userId,
      constraints,
      excludedRestaurantIds: resolution.excludedRestaurantIds,
      excludedDishKeywords: resolution.excludedDishKeywords,
      deps: input.deps,
      toolTraces,
    });
    componentTrace.push({
      component: "discovery_orchestrator",
      status: "EXECUTED",
      durationMs: Math.max(0, Date.now() - t3),
      summary: `Found ${discRes.restaurants.length} open restaurant(s) in ${constraints.city}${resolution.excludedRestaurantIds.length ? ` (excluding ${resolution.excludedRestaurantIds.join(",")})` : ""}${resolution.excludedDishKeywords.length ? ` (excluding ${resolution.excludedDishKeywords.join(",")})` : ""}`,
    });

    const t4 = Date.now();
    recommendations = planRecommendations({
      restaurants: discRes.restaurants,
      constraints,
      maxResults: 5,
      preferenceMemory: input.preferenceMemory,
    });
    componentTrace.push({
      component: "recommendation_planner",
      status: "EXECUTED",
      durationMs: Math.max(0, Date.now() - t4),
      summary: `Ranked ${recommendations.length} policy-eligible option(s)`,
    });

    if (recommendations.length === 0) {
      assistantMessage = `I couldn't find an open ${constraints.effectiveDiet} option in ${constraints.city} matching those filters. Would you like to adjust the budget, spice level, or cuisine?`;
    } else {
      const top = recommendations[0]!;
      if (
        input.autoAddTopRecommendation &&
        interpretation.intent === "order" &&
        resolution.followUpType === "NONE"
      ) {
        const t5 = Date.now();
        const cartRes = await orchestrateCartAction({
          userId: input.userId,
          interpretation,
          constraints,
          targetDishId: top.dishId,
          correlationId: input.correlationId,
          deps: input.deps,
          toolTraces,
        });
        cartView = cartRes.cart;
        componentTrace.push({
          component: "cart_orchestrator",
          status: cartRes.actionTaken === "blocked" ? "BLOCKED" : "EXECUTED",
          durationMs: Math.max(0, Date.now() - t5),
          summary:
            cartRes.actionTaken === "blocked"
              ? `Blocked (${cartRes.policyErrorCode})`
              : `Added top pick ${top.dishName} (${top.dishId}) to cart`,
        });
        if (cartView) {
          assistantMessage = `Added ${top.dishName} from ${top.restaurantName} (₹${top.dishPriceInr}, est. ${top.estimatedMinutes} min) to your cart. Cart total: ₹${cartView.pricing.total}. Say "preview order" when you're ready to review and confirm!`;
        } else {
          assistantMessage =
            cartRes.policyErrorMessage ??
            `Found ${recommendations.length} options starting with ${top.dishName} from ${top.restaurantName}.`;
        }
      } else {
        const prefix =
          resolution.followUpType === "REPLACE_DISH"
            ? `Here are top replacements without ${resolution.excludedDishKeywords.join(", ")}:`
            : resolution.followUpType === "ADJUST_SPICE"
              ? `Here are milder options (spice ≤ ${constraints.maxSpiceLevel ?? 2}/5):`
              : resolution.followUpType === "CHANGE_RESTAURANT"
                ? `Here are alternative open restaurants in ${constraints.city}:`
                : `Here are the top ${constraints.effectiveDiet} picks in ${constraints.city}:`;

        const listLines = recommendations
          .slice(0, 3)
          .map(
            (r) =>
              `${r.rank}. ${r.dishName} — ${r.restaurantName} (₹${r.dishPriceInr}, ~₹${r.estimatedAllInclusiveTotalInr} total, ${r.estimatedMinutes} min, spice ${r.spiceLevel}/5, ${r.rating.toFixed(1)}/5)`,
          );
        assistantMessage = [prefix, ...listLines, "Tell me which one to add to your cart!"].join(
          "\n",
        );
      }
    }
  }

  const nextState = updateConversationState({
    previous: prevState,
    conversationId: input.conversationId,
    constraints,
    resolution,
    recommendations,
    cart: cartView,
    preview: previewView
      ? {
          confirmationId: previewView.confirmationId,
          requiresHighValueConfirm: previewView.requiresHighValueConfirm,
        }
      : null,
    order: orderView ? { id: orderView.id, status: orderView.status } : null,
  });

  return {
    conversationId: nextState.conversationId,
    decisionMode,
    interpretation,
    constraints,
    assistantMessage,
    clarificationQuestion,
    recommendations,
    cartSnapshot: cartView ? (cartView as unknown as Record<string, unknown>) : null,
    orderPreview: previewView ? (previewView as unknown as Record<string, unknown>) : null,
    orderResult: orderResultPayload,
    multiTurnResolution: resolution as unknown as Record<string, unknown>,
    clarificationDecision: clarificationDecision as unknown as Record<string, unknown>,
    approvalPacket: approvalPacket ? (approvalPacket as unknown as Record<string, unknown>) : null,
    conversationState: nextState as unknown as Record<string, unknown>,
    componentTrace,
    toolTraces,
    totalLatencyMs: Math.max(0, Date.now() - startedAt),
    evaluatedAt: new Date().toISOString(),
  };
}
