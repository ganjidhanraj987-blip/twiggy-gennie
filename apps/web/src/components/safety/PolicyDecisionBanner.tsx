"use client";

import React from "react";
import { AlertTriangle, ShieldAlert, ShieldCheck } from "lucide-react";
import type { PolicyDecisionView } from "@twiggy/contracts";

export function PolicyDecisionBanner({ decision }: { decision: PolicyDecisionView }) {
  if (decision.allowed && decision.warnings.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-[#DCFCE7] px-4 py-3 text-xs font-medium text-[#14532D]">
        <ShieldCheck className="h-4 w-4 shrink-0" />
        <span>
          All dietary, allergen, availability & budget guardrails passed (Policy v
          {decision.policyVersion}).
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {decision.violations.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <div className="flex items-center gap-1.5 font-bold uppercase">
            <ShieldAlert className="h-4 w-4" />
            Blocked by PolicyEngine ({decision.violations.length})
          </div>
          <ul className="mt-2 space-y-1">
            {decision.violations.map((v, i) => (
              <li key={`${v.code}-${i}`}>{v.reason}</li>
            ))}
          </ul>
        </div>
      )}
      {decision.warnings.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <div className="flex items-center gap-1.5 font-bold uppercase">
            <AlertTriangle className="h-4 w-4" />
            Policy Notices ({decision.warnings.length})
          </div>
          <ul className="mt-2 space-y-1">
            {decision.warnings.map((w, i) => (
              <li key={`${w.code}-${i}`}>{w.reason}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
