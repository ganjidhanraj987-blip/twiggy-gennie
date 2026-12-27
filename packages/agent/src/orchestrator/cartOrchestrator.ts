import {
  addCartItem,
  removeCartItemByDishId,
  validateCartForCheckout,
  viewCart,
} from "@twiggy/commerce";
import {
  type CartView,
  type GenieExtractedConstraints,
  type GenieIntentInterpretation,
  type GenieToolTraceEntry,
} from "@twiggy/contracts";
import { normalizeUnknownError } from "@twiggy/shared";
import type { GenieToolCommerceDeps } from "../llm/tools";

export interface CartOrchestrationResult {
  cart: CartView | null;
  actionTaken: "added" | "set" | "removed" | "viewed" | "blocked" | "none";
  policyErrorCode: string | null;
  policyErrorMessage: string | null;
}

/**
 * Component 5 — Cart Orchestrator.
 * Executes policy-validated cart mutations (add, set quantity, quantity=0 removal, view)
 * against shared `@twiggy/commerce` services and records structured tool traces.
 */
export async function orchestrateCartAction(params: {
  userId: string;
  interpretation: GenieIntentInterpretation;
  constraints: GenieExtractedConstraints;
  targetDishId?: string | null;
  correlationId?: string;
  deps?: Partial<
    Pick<
      GenieToolCommerceDeps,
      "addCartItem" | "removeCartItemByDishId" | "viewCart" | "validateCartForCheckout"
    >
  >;
  toolTraces: GenieToolTraceEntry[];
}): Promise<CartOrchestrationResult> {
  const runAdd = params.deps?.addCartItem ?? addCartItem;
  const runRemove = params.deps?.removeCartItemByDishId ?? removeCartItemByDishId;
  const runView = params.deps?.viewCart ?? viewCart;
  const runValidate = params.deps?.validateCartForCheckout ?? validateCartForCheckout;

  // 1. View cart (with optional requestedBudget / requestedAllergens check)
  if (params.interpretation.intent === "view_cart") {
    const t0 = Date.now();
    const hasOverrides =
      params.constraints.requestedBudgetInr !== null ||
      params.constraints.requestedAllergens.length > 0;
    const cart = hasOverrides
      ? await runValidate(params.userId, {
          requestedBudget: params.constraints.requestedBudgetInr ?? undefined,
          requestedAllergens:
            params.constraints.requestedAllergens.length > 0
              ? params.constraints.requestedAllergens
              : undefined,
        })
      : await runView(params.userId);

    params.toolTraces.push({
      stepIndex: params.toolTraces.length,
      toolCallId: `tc_view_cart_${t0}`,
      toolName: "view_cart",
      args: hasOverrides
        ? { requestedBudget: params.constraints.requestedBudgetInr }
        : {},
      ok: true,
      errorCode: null,
      durationMs: Math.max(0, Date.now() - t0),
      timestamp: new Date().toISOString(),
    });

    return { cart, actionTaken: "viewed", policyErrorCode: null, policyErrorMessage: null };
  }

  // 2. Cart mutations (add / set_quantity / remove)
  if (!params.targetDishId) {
    return { cart: null, actionTaken: "none", policyErrorCode: null, policyErrorMessage: null };
  }

  const isRemove =
    params.interpretation.cartMutationKind === "remove" || params.constraints.quantity === 0;
  const mode =
    params.interpretation.cartMutationKind === "set_quantity" ? "set" : "increment";
  const quantity = isRemove ? 0 : Math.max(1, params.constraints.quantity ?? 1);
  const t0 = Date.now();

  try {
    const cart = isRemove
      ? await runRemove(params.userId, params.targetDishId)
      : await runAdd(
          params.userId,
          {
            dishId: params.targetDishId,
            quantity,
            mode,
            replaceCartOnRestaurantMismatch: false,
          },
          params.correlationId,
        );

    params.toolTraces.push({
      stepIndex: params.toolTraces.length,
      toolCallId: `tc_add_to_cart_${t0}`,
      toolName: "add_to_cart",
      args: { dishId: params.targetDishId, quantity, mode },
      ok: true,
      errorCode: null,
      durationMs: Math.max(0, Date.now() - t0),
      timestamp: new Date().toISOString(),
    });

    return {
      cart,
      actionTaken: isRemove ? "removed" : mode === "set" ? "set" : "added",
      policyErrorCode: null,
      policyErrorMessage: null,
    };
  } catch (err) {
    const normalized = normalizeUnknownError(err, params.correlationId);
    params.toolTraces.push({
      stepIndex: params.toolTraces.length,
      toolCallId: `tc_add_to_cart_err_${t0}`,
      toolName: "add_to_cart",
      args: { dishId: params.targetDishId, quantity, mode },
      ok: false,
      errorCode: normalized.body.error.code,
      durationMs: Math.max(0, Date.now() - t0),
      timestamp: new Date().toISOString(),
    });

    return {
      cart: null,
      actionTaken: "blocked",
      policyErrorCode: normalized.body.error.code,
      policyErrorMessage: normalized.body.error.message,
    };
  }
}
