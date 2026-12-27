'use client';

import React from "react";
import { Activity, AlertTriangle, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import {
  GENIE_INTERACTION_STATES,
  type GenieInteractionStateMeta,
} from "./interactionStateMachine";

export function GenieStateProgressBar({
  meta,
  isBusy = false,
  errorText,
  onRecover,
}: {
  meta: GenieInteractionStateMeta;
  isBusy?: boolean;
  errorText?: string | null;
  onRecover?: () => void;
}) {
  const progressPct = Math.round((meta.stepNumber / GENIE_INTERACTION_STATES.length) * 100);

  const badgeTone =
    meta.tone === "success"
      ? "bg-twiggy-mint text-twiggy-forest border-emerald-200"
      : meta.tone === "warning"
        ? "bg-amber-50 text-amber-800 border-amber-200"
        : meta.tone === "active"
          ? "bg-twiggy-orange-surface text-twiggy-orange border-orange-200"
          : "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <div
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-2 rounded-twiggy-sm border border-slate-200/80 bg-twiggy-cream/70 px-3 py-2 text-[11px]"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${badgeTone}`}
        >
          {isBusy ? (
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          ) : meta.tone === "success" ? (
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          ) : meta.tone === "warning" ? (
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Sparkles className="h-3 w-3" aria-hidden="true" />
          )}
          {meta.state}
        </span>
        <span className="truncate font-medium text-slate-600">{meta.description}</span>
      </div>

      <div className="flex items-center gap-2.5">
        {errorText && onRecover && (
          <button
            type="button"
            onClick={onRecover}
            className="rounded-md bg-twiggy-coral px-2 py-0.5 text-[10px] font-bold text-white hover:bg-rose-700"
          >
            Recover Session
          </button>
        )}
        <div className="hidden items-center gap-1.5 sm:flex">
          <Activity className="h-3 w-3 text-twiggy-orange" aria-hidden="true" />
          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-twiggy-orange transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="font-mono text-[10px] font-bold text-slate-500 tabular-nums">
            {meta.stepNumber}/{GENIE_INTERACTION_STATES.length}
          </span>
        </div>
      </div>
    </div>
  );
}
