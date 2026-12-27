import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CHECKOUT_STAGE_SPECS,
  CHECKOUT_STAGES,
  resolveActiveCheckoutStage,
  verifyServerOrderPreview,
} from "../../apps/web/src/components/checkout/checkoutFlow";
import type { CartView, OrderPreviewView, OrderView } from "@twiggy/contracts";

describe("Phase 09 · Step 9.6 — 7-Stage Server-Verified Cart & Checkout UX", () => {
  const validCart: CartView = {
    id: "cart_96",
    userId: "u_96",
    version: 4,
    cartHash: "f".repeat(64),
    restaurant: {
      id: "R001",
      name: "Chaat Hub 1",
      city: "Bengaluru",
      cuisine: "South Indian",
      isOpen: true,
      estimatedMinutes: 25,
      distanceKm: 3.2,
    },
    items: [
      {
        id: "ci_1",
        dishId: "D0001",
        dishName: "Mysore Masala Dosa",
        vegType: "veg",
        jainFriendly: false,
        allergens: [],
        allergenNotice: "No listed allergens in dataset",
        unitPrice: 200,
        quantity: 1,
        lineTotal: 200,
        prepMinutes: 10,
        available: true,
      },
    ],
    itemCount: 1,
    totalUnits: 1,
    pricing: {
      currency: "INR",
      subtotal: 200,
      deliveryFee: 30,
      freeDeliveryApplied: false,
      freeDeliveryThreshold: 499,
      taxRatePercent: 5,
      taxAmount: 10,
      total: 240,
      requiresHighValueConfirm: false,
    },
    isValidForCheckout: true,
    issues: [],
    updatedAt: "2026-12-24T08:00:00.000Z",
  };

  const serverPreview: OrderPreviewView = {
    confirmationId: "conf_srv_96",
    expiresAt: new Date(Date.now() + 300_000).toISOString(),
    expiresInSeconds: 300,
    cartVersion: 4,
    cartHash: "f".repeat(64),
    restaurant: {
      id: "R001",
      name: "Chaat Hub 1",
      city: "Bengaluru",
      isOpen: true,
      estimatedMinutes: 25,
    },
    deliveryAddress: "Indiranagar, Bengaluru",
    items: validCart.items,
    pricing: validCart.pricing,
    requiresHighValueConfirm: false,
    warnings: [],
  };

  it("defines all 7 mandatory checkout stages in exact order", () => {
    expect(CHECKOUT_STAGES).toEqual([
      "cart_review",
      "item_validation",
      "delivery_details",
      "price_summary",
      "confirmation_preview",
      "user_approval",
      "order_success",
    ]);
    expect(CHECKOUT_STAGE_SPECS).toHaveLength(7);
  });

  it("resolves active checkout stages cleanly from cart review through order success", () => {
    // 1. Empty cart -> cart_review
    expect(
      resolveActiveCheckoutStage({
        cart: null,
        selectedAddressId: null,
        preview: null,
        placedOrder: null,
      }),
    ).toBe("cart_review");

    // 2. Blocking policy issue -> item_validation
    expect(
      resolveActiveCheckoutStage({
        cart: {
          ...validCart,
          isValidForCheckout: false,
          issues: [{ code: "ALLERGEN_CONFLICT", severity: "BLOCKING", message: "Contains peanut" }],
        },
        selectedAddressId: "addr_1",
        preview: null,
        placedOrder: null,
      }),
    ).toBe("item_validation");

    // 3. Valid cart without selected address -> delivery_details
    expect(
      resolveActiveCheckoutStage({
        cart: validCart,
        selectedAddressId: null,
        preview: null,
        placedOrder: null,
      }),
    ).toBe("delivery_details");

    // 4. Address selected, awaiting server preview -> price_summary
    expect(
      resolveActiveCheckoutStage({
        cart: validCart,
        selectedAddressId: "addr_1",
        preview: null,
        placedOrder: null,
      }),
    ).toBe("price_summary");

    // 5. Server preview minted -> confirmation_preview / user_approval
    expect(
      resolveActiveCheckoutStage({
        cart: validCart,
        selectedAddressId: "addr_1",
        preview: serverPreview,
        placedOrder: null,
        awaitingApproval: false,
      }),
    ).toBe("confirmation_preview");

    expect(
      resolveActiveCheckoutStage({
        cart: validCart,
        selectedAddressId: "addr_1",
        preview: serverPreview,
        placedOrder: null,
        awaitingApproval: true,
      }),
    ).toBe("user_approval");

    // 6. Placed order -> order_success
    expect(
      resolveActiveCheckoutStage({
        cart: validCart,
        selectedAddressId: "addr_1",
        preview: null,
        placedOrder: { id: "ord_96" } as OrderView,
      }),
    ).toBe("order_success");
  });

  it("rejects missing, expired, or cart-hash-drifted previews and enforces >₹2,000 high-value flag", () => {
    // Authentic preview passes
    const ok = verifyServerOrderPreview({ preview: serverPreview, cart: validCart });
    expect(ok.authentic).toBe(true);
    expect(ok.expired).toBe(false);
    expect(ok.cartVersionMatches).toBe(true);
    expect(ok.requiresHighValueApproval).toBe(false);

    // Expired preview rejected
    const expired = verifyServerOrderPreview({
      preview: { ...serverPreview, expiresAt: "2020-01-01T00:00:00.000Z" },
      cart: validCart,
    });
    expect(expired.authentic).toBe(false);
    expect(expired.expired).toBe(true);

    // Cart mutated after preview -> hash/version mismatch rejected
    const drifted = verifyServerOrderPreview({
      preview: serverPreview,
      cart: { ...validCart, version: 5, cartHash: "e".repeat(64) },
    });
    expect(drifted.authentic).toBe(false);
    expect(drifted.cartVersionMatches).toBe(false);

    // Order strictly > ₹2,000 sets requiresHighValueApproval: true
    const hv = verifyServerOrderPreview({
      preview: {
        ...serverPreview,
        pricing: { ...serverPreview.pricing, total: 2625 },
        requiresHighValueConfirm: true,
      },
      cart: validCart,
    });
    expect(hv.authentic).toBe(true);
    expect(hv.requiresHighValueApproval).toBe(true);
  });

  it("verifies frontend API call signatures are cleanly aligned across cart, checkout, genie & orders", () => {
    const filesToCheck = [
      "apps/web/src/app/cart/page.tsx",
      "apps/web/src/components/checkout/CheckoutFlowShell.tsx",
      "apps/web/src/components/genie/GenieWorkspace.tsx",
      "apps/web/src/components/genie/GenieRightPanel.tsx",
      "apps/web/src/app/orders/page.tsx",
      "apps/web/src/app/orders/[id]/page.tsx",
    ];
    for (const rel of filesToCheck) {
      const txt = fs.readFileSync(path.resolve(process.cwd(), rel), "utf-8");
      expect(txt, `${rel} must pass { quantity } to cartApi.updateItem`).not.toMatch(
        /cartApi\.updateItem\([^,]+,\s*quantity\s*\)/,
      );
      expect(txt, `${rel} must pass options object to ordersApi.list`).not.toMatch(
        /\.list\(\s*1\s*,/,
      );
      if (txt.includes("ConfirmationTokenTimerCard")) {
        expect(
          txt,
          `${rel} must pass onRefreshPreview to ConfirmationTokenTimerCard`,
        ).not.toContain("onRefresh={");
      }
    }
  });
});
