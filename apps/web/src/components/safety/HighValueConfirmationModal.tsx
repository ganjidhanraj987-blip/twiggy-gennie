"use client";

import React, { useState } from "react";
import { ShieldAlert, X } from "lucide-react";
import { HIGH_VALUE_ORDER_THRESHOLD_INR, type OrderPreviewView } from "@twiggy/contracts";

/**
 * Step 6.4 — Explicit Renewed Confirmation Modal for Orders Above ₹2,000.
 * Displays server-generated preview totals (never client estimates) and requires
 * an explicit, un-prechecked user attestation before passing highValueConfirmed=true.
 */
export function HighValueConfirmationModal({
  preview,
  submitting = false,
  onConfirm,
  onCancel,
}: {
  preview: OrderPreviewView;
  submitting?: boolean;
  onConfirm: (confirmationId: string) => void;
  onCancel: () => void;
}) {
  const [attested, setAttested] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="high-value-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-rose-700">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <h2 id="high-value-modal-title" className="text-base font-bold text-zinc-900">
              High-Value Order Confirmation
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation modal"
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs text-zinc-600">
          Your order from <strong>{preview.restaurant.name}</strong> exceeds Twiggy&apos;s{" "}
          <strong>₹{HIGH_VALUE_ORDER_THRESHOLD_INR.toLocaleString("en-IN")}</strong> safety
          threshold. Please review the server-verified breakdown and confirm explicitly.
        </p>

        <div className="mt-4 space-y-1.5 rounded-xl border border-zinc-200 bg-[#FAF8F5] p-3.5 text-xs tabular-nums">
          <div className="flex justify-between text-zinc-600">
            <span>Subtotal ({preview.items.length} dishes)</span>
            <span>₹{preview.pricing.subtotal.toLocaleString("en-IN")}</span>
          </div>
          <div className="flex justify-between text-zinc-600">
            <span>Delivery Fee</span>
            <span>
              {preview.pricing.freeDeliveryApplied
                ? "FREE"
                : `₹${preview.pricing.deliveryFee.toLocaleString("en-IN")}`}
            </span>
          </div>
          <div className="flex justify-between text-zinc-600">
            <span>Taxes ({preview.pricing.taxRatePercent}%)</span>
            <span>₹{preview.pricing.taxAmount.toLocaleString("en-IN")}</span>
          </div>
          <div className="flex justify-between border-t border-zinc-200 pt-2 text-sm font-bold text-zinc-900">
            <span>Final Payable Total</span>
            <span>₹{preview.pricing.total.toLocaleString("en-IN")}</span>
          </div>
        </div>

        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-950">
          <input
            type="checkbox"
            checked={attested}
            onChange={(e) => setAttested(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-rose-300 text-[#14532D] focus:ring-[#16A34A]"
          />
          <span>
            I explicitly authorize placing this high-value order for{" "}
            <strong className="tabular-nums">
              ₹{preview.pricing.total.toLocaleString("en-IN")}
            </strong>{" "}
            (Confirmation ID: <code className="text-[11px]">{preview.confirmationId}</code>).
          </span>
        </label>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            Review Cart
          </button>
          <button
            type="button"
            disabled={!attested || submitting}
            onClick={() => onConfirm(preview.confirmationId)}
            className="rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {submitting
              ? "Placing Order..."
              : `Confirm & Pay ₹${preview.pricing.total.toLocaleString("en-IN")}`}
          </button>
        </div>
      </div>
    </div>
  );
}
