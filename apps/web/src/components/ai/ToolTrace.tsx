'use client';

import React, { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, ShieldAlert, Wrench } from "lucide-react";
import type { GenieToolTraceEntry } from "@twiggy/contracts";
import { cn } from "../../lib/utils";

/**
 * Step 9.2 — Collapsible Live Tool Execution Trace for the Genie AI Workspace.
 */
export function ToolTrace({
  traces,
  defaultExpanded = false,
  className,
}: {
  traces: readonly GenieToolTraceEntry[];
  defaultExpanded?: boolean;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (traces.length === 0) return null;

  const totalMs = traces.reduce((acc, t) => acc + t.durationMs, 0);
  const failedCount = traces.filter((t) => !t.ok).length;

  return (
    <div
      className={cn(
        "rounded-twiggy-md border border-slate-200 bg-twiggy-cream/80 text-xs",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left font-semibold text-twiggy-charcoal"
      >
        <span className="inline-flex items-center gap-1.5">
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
          )}
          <Wrench className="h-3.5 w-3.5 text-twiggy-fresh" />
          <span>
            Tool execution trace ({traces.length} call{traces.length > 1 ? "s" : ""})
          </span>
        </span>

        <span className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
          {failedCount > 0 && (
            <span className="rounded-full bg-twiggy-coral-surface px-2 py-0.5 font-bold text-twiggy-coral">
              {failedCount} blocked
            </span>
          )}
          <span className="text-slate-500">{totalMs}ms</span>
        </span>
      </button>

      {expanded && (
        <ol className="space-y-1.5 border-t border-slate-200/80 p-2.5">
          {traces.map((t) => (
            <li
              key={t.toolCallId}
              className={cn(
                "rounded-twiggy-sm border bg-white p-2.5",
                t.ok ? "border-slate-200" : "border-rose-200 bg-twiggy-coral-surface/40",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-twiggy-forest">
                  {t.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-twiggy-fresh" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5 text-twiggy-coral" />
                  )}
                  {t.toolName}
                </span>
                <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                  {t.errorCode ? `${t.errorCode} · ` : ""}
                  {t.durationMs}ms
                </span>
              </div>
              {Object.keys(t.args).length > 0 && (
                <pre className="mt-1.5 overflow-x-auto rounded-lg bg-slate-950 px-2.5 py-1.5 font-mono text-[10px] text-emerald-300">
                  <code>{JSON.stringify(t.args)}</code>
                </pre>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
