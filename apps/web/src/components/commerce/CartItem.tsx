"use client";

import React from "react";
import { AlertTriangle, Minus, Plus, Trash2 } from "lucide-react";
import type { CartItemView } from "@twiggy/contracts";
import { resolveDishImage } from "../../design-system";
import { TwiggyImage } from "../media/TwiggyImage";

interface CartItemProps {
  item: CartItemView;
  disabled?: boolean;
  onUpdateQuantity: (cartItemId: string, quantity: number) => void;
  onRemove: (cartItemId: string) => void;
}

/**
 * Chat 1 Upgrade — YumBites/Shuvon Khan inspired CartItem featuring a real circular dish photo,
 * coral-orange quantity pill stepper, dietary pill, and honest allergen disclosure.
 */
export function CartItem({ item, disabled = false, onUpdateQuantity, onRemove }: CartItemProps) {
  const visual = resolveDishImage(item.dishName);
  const badgeStyle = item.jainFriendly
    ? "border-emerald-700 bg-emerald-50 text-emerald-800"
    : item.vegType === "veg"
      ? "border-green-600 bg-green-50 text-green-700"
      : item.vegType === "egg"
        ? "border-amber-600 bg-amber-50 text-amber-800"
        : "border-rose-600 bg-rose-50 text-rose-700";

  const dietLabel = item.jainFriendly
    ? "Jain"
    : item.vegType === "veg"
      ? "Veg"
      : item.vegType === "egg"
        ? "Egg"
        : "Non-Veg";

  return (
    <div className="rounded-card border border-slate-200/85 bg-white p-3.5 shadow-surface transition hover:border-twiggy-orange/40">
      <div className="flex items-start gap-3">
        <TwiggyImage
          visual={visual}
          fill
          sizes="72px"
          className="h-16 w-16 shrink-0 rounded-full border border-slate-200"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${badgeStyle}`}
                >
                  {dietLabel}
                </span>
                <h4 className="truncate text-sm font-bold text-twiggy-charcoal">{item.dishName}</h4>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                ₹{item.unitPrice} each · {item.prepMinutes} min prep
              </p>
            </div>

            <div className="text-right">
              <p className="text-sm font-bold text-twiggy-charcoal tabular-nums">
                ₹{item.lineTotal}
              </p>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onRemove(item.id)}
                className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-twiggy-coral disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Remove
              </button>
            </div>
          </div>

          {!item.available && (
            <div className="mt-2 flex items-center gap-1.5 rounded-twiggy-sm bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Currently unavailable — remove to proceed.</span>
            </div>
          )}

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">{item.allergenNotice}</span>
            <div className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-twiggy-orange-surface p-0.5">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                aria-label={`Decrease quantity of ${item.dishName}`}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-twiggy-charcoal shadow-sm transition hover:bg-slate-50"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="min-w-[1.75rem] text-center text-xs font-bold text-twiggy-charcoal tabular-nums">
                {item.quantity}
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                aria-label={`Increase quantity of ${item.dishName}`}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-twiggy-orange text-white shadow-sm transition hover:bg-twiggy-orange-hover"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
