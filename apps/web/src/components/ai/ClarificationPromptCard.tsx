'use client';

import React from "react";
import { ArrowRight, HelpCircle, Sparkles } from "lucide-react";
import type { ClarificationDecision, ClarificationOption } from "@twiggy/contracts";

/**
 * Step 8.5 — Crisp Single-Question Clarification Card for the Genie Workspace.
 * Renders Genie's 1 focused question along with 1-click quick-reply option chips
 * (e.g. "Jain meal (strict Jain-friendly)" vs "Regular vegetarian meal").
 */
export function ClarificationPromptCard({
  decision,
  onSelectOption,
  disabled = false,
}: {
  decision: ClarificationDecision;
  onSelectOption?: (option: ClarificationOption) => void;
  disabled?: boolean;
}) {
  if (!decision.shouldAsk || !decision.question) return null;

  return (
    <div className="rounded-2xl border border-amber-200 bg-[#FAF8F5] p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
          <HelpCircle className="h-3.5 w-3.5 text-amber-600" />
          Quick Clarification (1 Question)
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-zinc-500">
          <Sparkles className="h-3 w-3 text-[#16A34A]" />
          {decision.trigger}
        </span>
      </div>

      <p className="mt-2.5 text-sm font-semibold text-zinc-900">{decision.question}</p>

      {decision.options.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {decision.options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectOption?.(opt)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#14532D] transition hover:border-[#14532D] hover:bg-[#DCFCE7] disabled:opacity-50"
            >
              <span>{opt.label}</span>
              <ArrowRight className="h-3 w-3 text-[#16A34A]" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
