import { createHash, timingSafeEqual } from "node:crypto";

export interface CartHashInput {
  userId: string;
  restaurantId: string;
  cartVersion: number;
  items: ReadonlyArray<{ dishId: string; quantity: number; unitPrice: number }>;
  total: number;
}

/**
 * Computes a deterministic SHA-256 hash of cart contents bound to OrderConfirmation.
 * Any material cart edit (dish, quantity, live menu price, restaurant, version, total)
 * changes cartHash/cartVersion and invalidates prior confirmation tokens.
 */
export function computeCartHash(input: CartHashInput): string {
  const sortedItems = [...input.items]
    .sort((a, b) => a.dishId.localeCompare(b.dishId))
    .map((it) => `${it.dishId}:${it.quantity}:${it.unitPrice}`);

  const canonical = JSON.stringify({
    u: input.userId,
    r: input.restaurantId,
    v: input.cartVersion,
    i: sortedItems,
    t: input.total,
  });

  return createHash("sha256").update(canonical).digest("hex");
}

/**
 * Constant-time comparison for 64-char SHA-256 hex digests bound to OrderConfirmation.
 */
export function verifyCartHashMatch(expectedHash: string, actualHash: string): boolean {
  const a = Buffer.from(expectedHash, "utf8");
  const b = Buffer.from(actualHash, "utf8");
  if (a.length !== b.length || a.length === 0) {
    return false;
  }
  return timingSafeEqual(a, b);
}
