"use client";

import React from "react";
import { AlertCircle, Clock, ShoppingBag, Store, Trash2 } from "lucide-react";
import type { CartView } from "@twiggy/contracts";
import { CartItem } from "./CartItem";
import { PriceSummary } from "./PriceSummary";

interface LiveCartPanelProps {
  cart: CartView | null;
  mutating?: boolean;
  onUpdateQuantity: (cartItemId: string, quantity: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  onClearCart: () => void;
  onPreviewCheckout: () => void;
}

export function LiveCartPanel({
  cart,
  mutating = false,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onPreviewCheckout,
}: LiveCartPanelProps) {
  const isEmpty = !cart || cart.items.length === 0;
  const blocking = cart?.issues.filter((i) => i.severity === "BLOCKING") ?? [];

  return (
    <aside className="flex h-full flex-col rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <header className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]">
            <ShoppingBag className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-zinc-900">Live Cart</h2>
            <p className="text-xs text-zinc-500">
              {isEmpty
                ? "Your cart updates as Genie works"
                : `${cart.totalUnits} item(s) · v${cart.version}`}
            </p>
          </div>
        </div>
        {!isEmpty && (
          <button
            type="button"
            disabled={mutating}
            onClick={onClearCart}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </header>

      {isEmpty ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
          <p className="text-xl font-bold text-zinc-900 tabular-nums">₹0.00</p>
          <p className="mt-1 text-sm text-zinc-500">No items yet</p>
        </div>
      ) : (
        <>
          {cart.restaurant && (
            <div className="flex items-center justify-between border-b border-zinc-100 bg-[#FAF8F5]/70 px-5 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <Store className="h-4 w-4 shrink-0 text-[#14532D]" />
                <span className="truncate text-sm font-semibold text-zinc-900">
                  {cart.restaurant.name}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-zinc-700 tabular-nums">
                <Clock className="h-3 w-3 text-[#16A34A]" />
                {cart.restaurant.estimatedMinutes} min
              </span>
            </div>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {cart.items.map((item) => (
              <CartItem
                key={item.id}
                item={item}
                disabled={mutating}
                onUpdateQuantity={onUpdateQuantity}
                onRemove={onRemoveItem}
              />
            ))}
          </div>

          <div className="space-y-3 border-t border-zinc-100 p-5">
            {blocking.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {blocking.map((issue, idx) => (
                  <div key={`${issue.code}-${idx}`} className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{issue.message}</span>
                  </div>
                ))}
              </div>
            )}
            <PriceSummary pricing={cart.pricing} />
            <button
              type="button"
              disabled={mutating || !cart.isValidForCheckout}
              onClick={onPreviewCheckout}
              className="w-full rounded-xl bg-[#14532D] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#166534] disabled:bg-zinc-300"
            >
              Preview Order · ₹{cart.pricing.total}
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
