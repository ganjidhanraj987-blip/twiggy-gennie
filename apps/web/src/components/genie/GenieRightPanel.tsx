'use client';

import React from "react";
import type { CartView, OrderPreviewView } from "@twiggy/contracts";
import { CheckoutPreview } from "../commerce/CheckoutPreview";
import { LiveCartPanel } from "../commerce/LiveCartPanel";
import { ConfirmationTokenTimerCard } from "../safety/ConfirmationTokenTimerCard";

export interface GenieRightPanelProps {
  cart: CartView | null;
  preview: OrderPreviewView | null;
  mutating?: boolean;
  placingOrder?: boolean;
  onUpdateQuantity: (cartItemId: string, quantity: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  onClearCart: () => void;
  onPreviewCheckout: () => void;
  onConfirmCheckout: (payload: { confirmationId: string; highValueConfirmed: boolean }) => void;
  onClosePreview: () => void;
}

/**
 * Step 9.4 — Right Panel of the Signature 3-Panel Genie Workspace.
 * Renders Live Cart (restaurant info, item quantities, server-verified total) and toggles
 * seamlessly into the server-generated CheckoutPreview + live ConfirmationTokenTimerCard.
 */
export function GenieRightPanel({
  cart,
  preview,
  mutating = false,
  placingOrder = false,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onPreviewCheckout,
  onConfirmCheckout,
  onClosePreview,
}: GenieRightPanelProps) {
  if (preview) {
    return (
      <aside
        aria-label="Server checkout preview"
        className="flex h-full flex-col gap-3 overflow-y-auto p-3.5"
      >
        <ConfirmationTokenTimerCard
          confirmationId={preview.confirmationId}
          expiresAt={preview.expiresAt}
          cartVersion={preview.cartVersion}
          cartHash={preview.cartHash}
          totalInr={preview.pricing.total}
          requiresHighValueConfirm={preview.requiresHighValueConfirm}
          onRefreshPreview={onPreviewCheckout}
        />
        <CheckoutPreview
          preview={preview}
          submitting={placingOrder}
          onConfirm={onConfirmCheckout}
          onBack={onClosePreview}
        />
      </aside>
    );
  }

  return (
    <div className="h-full p-3.5">
      <LiveCartPanel
        cart={cart}
        mutating={mutating}
        onUpdateQuantity={onUpdateQuantity}
        onRemoveItem={onRemoveItem}
        onClearCart={onClearCart}
        onPreviewCheckout={onPreviewCheckout}
      />
    </div>
  );
}
