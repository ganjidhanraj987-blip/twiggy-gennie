'use client';

import React from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";

/**
 * Step 6.5 — Displays catalog trust isolation status without ever rendering raw
 * untrusted prompt-injection payloads into user or assistant instructions.
 */
export function PromptInjectionShieldBadge({
  flaggedInjection,
  threatCategories = [],
}: {
  flaggedInjection: boolean;
  threatCategories?: readonly string[];
}) {
  if (!flaggedInjection) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#14532D]">
        <ShieldCheck className="h-3 w-3 text-[#16A34A]" />
        Untrusted Catalog Data Isolated
      </span>
    );
  }

  return (
    <span
      title={
        threatCategories.length > 0
          ? `Blocked threats: ${threatCategories.join(", ")}`
          : "Suspicious prompt instructions stripped from catalog text"
      }
      className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-900"
    >
      <ShieldAlert className="h-3 w-3 text-rose-600" />
      Injection Stripped{threatCategories.length > 0 ? ` (${threatCategories.join(", ")})` : ""}
    </span>
  );
}
