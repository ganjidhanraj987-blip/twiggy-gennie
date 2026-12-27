"use client";

import React from "react";
import { AlertTriangle, ShieldAlert, ShieldCheck, Wallet } from "lucide-react";
import { HIGH_VALUE_ORDER_THRESHOLD_INR } from "@twiggy/contracts";

/**
 * Step 6.4 — Three-Concept Budget Guardrail Meter.
 * Visualizes server-calculated payable total against:
 *   1. Saved Default Budget
 *   2. Current Request Budget (never silently exceeded)
 *   3. Hard ₹2,000 Renewed Confirmation Threshold
 */
export function BudgetGuardrailMeter({
  totalInr,
  defaultBudgetInr,
  requestedBudgetInr,
}: {
  totalInr: number;
  defaultBudgetInr: number;
  requestedBudgetInr?: number | null;
}) {
  const activeCap = requestedBudgetInr ?? defaultBudgetInr;
  const pct = activeCap > 0 ? Math.min(100, Math.round((totalInr / activeCap) * 100)) : 0;
  const exceedsReq = requestedBudgetInr != null && totalInr > requestedBudgetInr;
  const exceedsDefault = totalInr > defaultBudgetInr;
  const exceedsHard2k = totalInr > HIGH_VALUE_ORDER_THRESHOLD_INR;

  const barColor =
    exceedsHard2k || exceedsReq ? "bg-rose-600" : exceedsDefault ? "bg-amber-500" : "bg-[#16A34A]";

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#14532D]">
          <Wallet className="h-4 w-4 text-[#16A34A]" />
          3-Tier Budget Guardrail
        </span>
        <span className="text-sm font-bold text-zinc-900 tabular-nums">
          ₹{totalInr.toLocaleString("en-IN")}
        </span>
      </div>

      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-100">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
        <div className="rounded-xl border border-zinc-200 bg-[#FAF8F5] p-2">
          <div className="text-zinc-500">Default Budget</div>
          <div className="mt-0.5 font-semibold text-zinc-900 tabular-nums">
            ₹{defaultBudgetInr.toLocaleString("en-IN")}
          </div>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-[#FAF8F5] p-2">
          <div className="text-zinc-500">Request Cap</div>
          <div className="mt-0.5 font-semibold text-zinc-900 tabular-nums">
            {requestedBudgetInr != null
              ? `₹${requestedBudgetInr.toLocaleString("en-IN")}`
              : "Not set"}
          </div>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-[#FAF8F5] p-2">
          <div className="text-zinc-500">Hard Limit</div>
          <div className="mt-0.5 font-semibold text-zinc-900 tabular-nums">
            ₹{HIGH_VALUE_ORDER_THRESHOLD_INR.toLocaleString("en-IN")}
          </div>
        </div>
      </div>

      {exceedsHard2k ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>
            Total exceeds ₹{HIGH_VALUE_ORDER_THRESHOLD_INR.toLocaleString("en-IN")} by{" "}
            <strong className="tabular-nums">
              ₹{(totalInr - HIGH_VALUE_ORDER_THRESHOLD_INR).toLocaleString("en-IN")}
            </strong>
            . Renewed explicit confirmation is mandatory before order placement.
          </span>
        </div>
      ) : exceedsReq ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>
            Exceeds requested budget (₹{requestedBudgetInr!.toLocaleString("en-IN")}) by{" "}
            <strong className="tabular-nums">
              ₹{(totalInr - requestedBudgetInr!).toLocaleString("en-IN")}
            </strong>
            . Trim items or explicitly approve the budget override.
          </span>
        </div>
      ) : exceedsDefault ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Above your saved default budget of ₹{defaultBudgetInr.toLocaleString("en-IN")} by{" "}
            <strong className="tabular-nums">
              ₹{(totalInr - defaultBudgetInr).toLocaleString("en-IN")}
            </strong>
            .
          </span>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#DCFCE7] px-3 py-2 text-xs font-medium text-[#14532D]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#16A34A]" />
          <span>
            Within budget — ₹{Math.max(0, activeCap - totalInr).toLocaleString("en-IN")} headroom
            remaining.
          </span>
        </div>
      )}
    </div>
  );
}
