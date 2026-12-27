import {
  ALLOWED_ORDER_TRANSITIONS,
  CANCELLABLE_ORDER_STATUSES,
  ERROR_CODES,
  type OrderStatus,
} from "@twiggy/contracts";
import { AppError } from "@twiggy/shared";
import {
  deriveSimulatedStatusWithConfig,
  resolveOrderSimulatorConfig,
} from "./orderLifecycleSimulator";

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from].includes(to);
}

export function isOrderCancellable(status: OrderStatus): boolean {
  return CANCELLABLE_ORDER_STATUSES.includes(status);
}

export function assertValidOrderTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransitionOrderStatus(from, to)) {
    throw new AppError(
      ERROR_CODES.INVALID_ORDER_TRANSITION,
      `Cannot transition order from "${from}" to "${to}".`,
      409,
      { from, to, allowed: ALLOWED_ORDER_TRANSITIONS[from] },
    );
  }
}

/**
 * Deterministic timestamp-driven order status derivation (crash-proof across restarts).
 * Delegates to the configurable Step 6.7 Order Lifecycle Simulator engine while
 * preserving exact backwards compatibility for scale-based calls.
 */
export function deriveSimulatedOrderStatus(
  placedAt: Date,
  currentStatus: OrderStatus,
  now: Date = new Date(),
  scale?: number,
): OrderStatus {
  const config = resolveOrderSimulatorConfig(scale !== undefined ? { scale } : {});
  return deriveSimulatedStatusWithConfig(placedAt, currentStatus, now, config);
}
