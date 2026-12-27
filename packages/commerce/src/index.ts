import { CANCELLABLE_ORDER_STATUSES, DEFAULT_DELIVERY_FEE_INR } from "@twiggy/contracts";
import { assertDishAllowedForUser } from "@twiggy/policy-engine";
import { calculateDeliveryEtaMinutes, computeCartHash } from "@twiggy/shared";

export const COMMERCE_MODULE_INFO = {
  name: "@twiggy/commerce",
  deliveryFeeInr: DEFAULT_DELIVERY_FEE_INR,
  cancellableStatuses: CANCELLABLE_ORDER_STATUSES,
} as const;

export * from "./deliveryService";
export * from "./discoveryService";
export * from "./menuService";
export * from "./cartService";
export * from "./confirmationService";
export * from "./orderLifecycleSimulator";
export * from "./orderStateMachine";
export * from "./liveOrderEventBus";
export * from "./orderService";
export { assertDishAllowedForUser, calculateDeliveryEtaMinutes, computeCartHash };
export * from "./groupOrderService";
export * from "./contextualDiscoveryService";
