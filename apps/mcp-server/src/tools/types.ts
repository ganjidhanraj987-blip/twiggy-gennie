import type {
  addCartItem,
  cancelOrder,
  discoverRestaurants,
  getOrderById,
  getRestaurantMenu,
  placeOrder,
  previewOrder,
  removeCartItemByDishId,
  validateCartForCheckout,
  viewCart,
} from "@twiggy/commerce";
import type { McpToolAnnotations, McpToolName } from "@twiggy/contracts";

/**
 * Injectable commerce service dependencies for the 8 MCP tools.
 * Defaults to the real `@twiggy/commerce` spine in production and enables
 * deterministic, zero-DB unit testing of every tool handler in Vitest.
 */
export interface McpCommerceDependencies {
  discoverRestaurants: typeof discoverRestaurants;
  getRestaurantMenu: typeof getRestaurantMenu;
  addCartItem: typeof addCartItem;
  removeCartItemByDishId: typeof removeCartItemByDishId;
  viewCart: typeof viewCart;
  validateCartForCheckout: typeof validateCartForCheckout;
  previewOrder: typeof previewOrder;
  placeOrder: typeof placeOrder;
  getOrderById: typeof getOrderById;
  cancelOrder: typeof cancelOrder;
}

export interface McpToolDefinitionMeta {
  name: McpToolName;
  title: string;
  order: number;
  category: "Discovery" | "Cart" | "Checkout" | "Orders";
  description: string;
  untrustedCatalogOutput: boolean;
  annotations: McpToolAnnotations;
  policyGuardrails: readonly string[];
  possibleErrorCodes: readonly string[];
}
