"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Leaf,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Store,
  XCircle,
} from "lucide-react";
import type { OrderApprovalPacket } from "@twiggy/contracts";

/**
 * Step 8.6 — Complete In-Chat Genie Order Approval Card.
 * Displays the server-verified 10-point OrderApprovalPacket (items, quantities, unit prices,
 * subtotal, delivery fee, GST, final total, restaurant, ETA, dietary/allergen compliance,
 * live confirmation TTL countdown) and enforces explicit approval (+ renewed >₹2,000 lock).
 */
export function OrderApprovalCard({
  packet,
  submitting = false,
  onApprove,
  onDecline,
}: {
  packet: OrderApprovalPacket;
  submitting?: boolean;
  onApprove: (payload: { confirmationId: string; highValueConfirmed: boolean }) => void;
  onDecline: (confirmationId: string) => void;
}) {
  const [highValueAttested, setHighValueAttested] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    Math.max(0, Math.floor((new Date(packet.expiresAt).getTime() - Date.now()) / 1000)),
  );

  useEffect(() => {
    const tick = () =>
      setRemainingSec(
        Math.max(0, Math.floor((new Date(packet.expiresAt).getTime() - Date.now()) / 1000)),
      );
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [packet.expiresAt]);

  const expired = remainingSec <= 0;
  const canApprove =
    !submitting && !expired && (!packet.requiresHighValueConfirm || highValueAttested);
  const mins = Math.floor(remainingSec / 60);
  const secs = String(remainingSec % 60).padStart(2, "0");

  return (
    <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-3.5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#14532D]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
            Server-Verified Order Approval
          </span>
          <h3 className="mt-1.5 flex items-center gap-1.5 text-base font-bold text-zinc-900">
            <Store className="h-4 w-4 text-[#14532D]" />
            {packet.restaurant.name}{" "}
            <span className="text-xs font-medium text-zinc-500">({packet.restaurant.city})</span>
          </h3>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-600">
            <MapPin className="h-3.5 w-3.5 text-zinc-400" />
            {packet.deliveryAddress}
          </p>
        </div>

        <div className="text-right tabular-nums">
          <div className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-xs font-bold text-[#14532D]">
            <Clock className="h-3.5 w-3.5 text-[#16A34A]" />
            ETA {packet.restaurant.estimatedMinutes} min
          </div>
          <p
            className={`mt-1 font-mono text-[11px] ${expired ? "font-bold text-rose-600" : "text-zinc-500"}`}
          >
            {expired ? "Preview expired" : `Token expires in ${mins}:${secs}`}
          </p>
        </div>
      </div>

      {/* Dietary & Allergen Compliance Strip */}
      <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-[#FAF8F5] px-3 py-2 text-xs text-[#14532D]">
        <Leaf className="h-4 w-4 shrink-0 text-[#16A34A]" />
        <span className="font-medium">{packet.dietarySummary.dietaryComplianceLabel}</span>
      </div>

      {/* Itemized Table: Dish · Qty · Unit Price · Line Total */}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-200 text-[11px] uppercase text-zinc-500">
              <th className="py-1.5 font-semibold">Item</th>
              <th className="py-1.5 text-center font-semibold">Qty</th>
              <th className="py-1.5 text-right font-semibold">Unit Price</th>
              <th className="py-1.5 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 tabular-nums">
            {packet.items.map((item) => (
              <tr key={item.dishId}>
                <td className="py-2 pr-2">
                  <div className="font-semibold text-zinc-900">{item.dishName}</div>
                  <div className="text-[10px] text-zinc-500">
                    {item.jainFriendly ? "Jain-Certified Veg" : item.vegType.toUpperCase()} ·{" "}
                    {item.allergenNotice}
                  </div>
                </td>
                <td className="py-2 text-center font-semibold text-zinc-800">{item.quantity}×</td>
                <td className="py-2 text-right text-zinc-600">₹{item.unitPriceInr}</td>
                <td className="py-2 text-right font-semibold text-zinc-900">
                  ₹{item.lineTotalInr}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pricing Summary */}
      <dl className="mt-3 space-y-1 border-t border-zinc-200 pt-3 text-xs tabular-nums">
        <div className="flex justify-between text-zinc-600">
          <dt>Subtotal</dt>
          <dd>₹{packet.pricing.subtotal.toLocaleString("en-IN")}</dd>
        </div>
        <div className="flex justify-between text-zinc-600">
          <dt>Delivery Fee</dt>
          <dd>
            {packet.pricing.freeDeliveryApplied
              ? "FREE"
              : `₹${packet.pricing.deliveryFee.toLocaleString("en-IN")}`}
          </dd>
        </div>
        <div className="flex justify-between text-zinc-600">
          <dt>GST ({packet.pricing.taxRatePercent}%)</dt>
          <dd>₹{packet.pricing.taxAmount.toLocaleString("en-IN")}</dd>
        </div>
        <div className="flex justify-between border-t border-zinc-200 pt-2 text-sm font-bold text-zinc-900">
          <dt>Final Payable Total</dt>
          <dd>₹{packet.pricing.total.toLocaleString("en-IN")}</dd>
        </div>
      </dl>

      {/* Mandatory High-Value Renewed Confirmation Checkbox (> ₹2,000) */}
      {packet.requiresHighValueConfirm && (
        <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-950">
          <input
            type="checkbox"
            checked={highValueAttested}
            onChange={(e) => setHighValueAttested(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-rose-300 text-[#14532D]"
          />
          <span className="flex items-start gap-1.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>
              I explicitly authorize this high-value order totaling{" "}
              <strong className="tabular-nums">
                ₹{packet.pricing.total.toLocaleString("en-IN")}
              </strong>{" "}
              (above ₹{packet.highValueThresholdInr.toLocaleString("en-IN")}).
            </span>
          </span>
        </label>
      )}

      {/* Explicit Approval / Decline Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={submitting}
          onClick={() => onDecline(packet.confirmationId)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          <XCircle className="h-3.5 w-3.5 text-rose-600" />
          Edit Cart
        </button>

        <button
          type="button"
          disabled={!canApprove}
          onClick={() =>
            onApprove({
              confirmationId: packet.confirmationId,
              highValueConfirmed: highValueAttested,
            })
          }
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:bg-zinc-300"
        >
          <CheckCircle2 className="h-4 w-4" />
          {submitting
            ? "Placing Order..."
            : expired
              ? "Preview Expired — Refresh"
              : `Approve & Place Order · ₹${packet.pricing.total.toLocaleString("en-IN")}`}
        </button>
      </div>

      <p className="mt-2 font-mono text-[10px] text-zinc-400">
        Confirmation ID: {packet.confirmationId} · Cart v{packet.cartVersion}
      </p>
    </section>
  );
}
