'use client';

import React from "react";
import { CheckCircle2, Cpu, HelpCircle, ShieldAlert, Workflow } from "lucide-react";
import type {
  GenieAgentComponentId,
  GenieComponentTraceEntry,
  GenieDecisionMode,
} from "@twiggy/contracts";

const COMPONENT_LABELS: Record<GenieAgentComponentId, { order: string; title: string }> = {
  intent_interpreter: { order: "01", title: "Intent Interpreter" },
  constraint_extractor: { order: "02", title: "Constraint Extractor" },
  discovery_orchestrator: { order: "03", title: "Discovery Orchestrator" },
  recommendation_planner: { order: "04", title: "Recommendation Planner" },
  cart_orchestrator: { order: "05", title: "Cart Orchestrator" },
  confirmation_manager: { order: "06", title: "Confirmation Manager" },
  tracking_assistant: { order: "07", title: "Tracking Assistant" },
};

/**
 * Step 8.2 — Live 7-Component Genie Orchestrator Trace & Ask-vs-Act Decision Card.
 */
export function AgentArchitectureTrace({
  decisionMode,
  componentTrace,
  totalLatencyMs,
}: {
  decisionMode: GenieDecisionMode;
  componentTrace: readonly GenieComponentTraceEntry[];
  totalLatencyMs?: number;
}) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#14532D]">
          <Workflow className="h-4 w-4 text-[#16A34A]" />
          Genie Orchestrated Pipeline
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-[#DCFCE7] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#14532D]">
            {decisionMode === "ASK_CLARIFICATION" ? (
              <HelpCircle className="h-3 w-3" />
            ) : (
              <Cpu className="h-3 w-3" />
            )}
            {decisionMode}
          </span>
          {totalLatencyMs !== undefined && (
            <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
              {totalLatencyMs}ms
            </span>
          )}
        </div>
      </div>

      <ol className="mt-3 space-y-2">
        {componentTrace.map((step, idx) => {
          const meta = COMPONENT_LABELS[step.component];
          const isBlocked = step.status === "BLOCKED";
          return (
            <li
              key={`${step.component}-${idx}`}
              className={
                isBlocked
                  ? "flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/70 p-2.5 text-xs"
                  : "flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-[#FAF8F5] p-2.5 text-xs"
              }
            >
              <span className="mt-0.5 rounded-md bg-[#14532D] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                {meta.order}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-900">{meta.title}</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-zinc-500 tabular-nums">
                    {isBlocked ? (
                      <ShieldAlert className="h-3 w-3 text-rose-600" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3 text-[#16A34A]" />
                    )}
                    {step.durationMs}ms
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-600">{step.summary}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
