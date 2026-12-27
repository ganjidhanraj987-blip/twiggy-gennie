'use client';

import React, { useState } from "react";
import { Clock, MapPin, ShieldAlert, ShieldCheck, Store } from "lucide-react";
import type { OrderPreviewView } from "@twiggy/contracts";

interface CheckoutPreviewProps {
  preview: OrderPreviewView;
  submitting?: boolean;
  onConfirm: (payload: { confirmationId: string; highValueConfirmed: boolean }) => void;
  onBack: () => void;
}

export function CheckoutPreview({
  preview,
  submitting = false,
  onConfirm,
  onBack,
}: CheckoutPreviewProps) {
  const [highValueConfirmed, setHighValueConfirmed] = useState(false);
  const canPlace = !submitting && (!preview.requiresHighValueConfirm || highValueConfirmed);

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4 border-b border-zinc-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#14532D]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Server-Verified Preview
          </span>
          <h2 className="mt-2 text-lg font-bold text-zinc-900">Confirm Your Order</h2>
          <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
            Confirmation ID: {preview.confirmationId}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-zinc-500">Estimated Delivery</p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-[#14532D] tabular-nums">
            <Clock className="h-4 w-4" />
            {preview.restaurant.estimatedMinutes} min
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 rounded-xl bg-[#FAF8F5] p-3.5 sm:grid-cols-2">
        <div className="flex items-start gap-2">
          <Store className="mt-0.5 h-4 w-4 text-[#14532D]" />
          <div>
            <p className="text-xs text-zinc-500">Restaurant</p>
            <p className="text-sm font-semibold text-zinc-900">{preview.restaurant.name}</p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 text-[#14532D]" />
          <div>
            <p className="text-xs text-zinc-500">Delivering to</p>
            <p className="text-sm font-semibold text-zinc-900">{preview.deliveryAddress}</p>
          </div>
        </div>
      </div>

      <ul className="mt-4 divide-y divide-zinc-100">
        {preview.items.map((item) => (
          <li key={item.id} className="flex items-center justify-between py-2.5 text-sm">
            <span>
              <strong className="tabular-nums">{item.quantity}×</strong> {item.dishName}
            </span>
            <span className="font-medium tabular-nums">₹{item.lineTotal}</span>
          </li>
        ))}
      </ul>

      <dl className="mt-4 space-y-1.5 border-t border-zinc-200 pt-3 text-sm">
        <div className="flex justify-between text-zinc-600">
          <dt>Subtotal</dt>
          <dd className="tabular-nums">₹{preview.pricing.subtotal}</dd>
        </div>
        <div className="flex justify-between text-zinc-600">
          <dt>Delivery Fee</dt>
          <dd className="tabular-nums">
            {preview.pricing.freeDeliveryApplied ? "FREE" : `₹${preview.pricing.deliveryFee}`}
          </dd>
        </div>
        {preview.pricing.taxRatePercent > 0 && (
          <div className="flex justify-between text-zinc-600">
            <dt>GST ({preview.pricing.taxRatePercent}%)</dt>
            <dd className="tabular-nums">₹{preview.pricing.taxAmount}</dd>
          </div>
        )}
        <div className="flex justify-between pt-2 text-base font-bold text-zinc-900">
          <dt>Final Total</dt>
          <dd className="tabular-nums">₹{preview.pricing.total}</dd>
        </div>
      </dl>

      {preview.requiresHighValueConfirm && (
        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <input
            type="checkbox"
            checked={highValueConfirmed}
            onChange={(e) => setHighValueConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-amber-400"
          />
          <span className="flex items-start gap-1.5">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              I explicitly approve placing this order totaling <strong>₹{preview.pricing.total}</strong>{" "}
              (above ₹2,000 threshold).
            </span>
          </span>
        </label>
      )}

      <div className="mt-5 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          Back
        </button>
        <button
          type="button"
          disabled={!canPlace}
          onClick={() => onConfirm({ confirmationId: preview.confirmationId, highValueConfirmed })}
          className="flex-1 rounded-xl bg-[#14532D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:bg-zinc-300"
        >
          {submitting ? "Placing Order..." : `Place Order · ₹${preview.pricing.total}`}
        </button>
      </div>
    </section>
  );
}
