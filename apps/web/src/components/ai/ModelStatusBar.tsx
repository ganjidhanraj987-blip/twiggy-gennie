'use client';

import React from "react";
import { AlertTriangle, Cpu, Sparkles, Zap } from "lucide-react";
import type { GenieModelStatusResponse, LlmTokenUsage } from "@twiggy/contracts";

/**
 * Step 8.1 — Genie AI Model Status & Live Token/Cost Telemetry Strip.
 * Displays active provider/model, streaming & tool-calling readiness, and per-turn
 * token + estimated USD cost metrics without ever exposing API keys.
 */
export function ModelStatusBar({
  status,
  lastUsage,
}: {
  status?: GenieModelStatusResponse | null;
  lastUsage?: LlmTokenUsage | null;
}) {
  const ready = status?.ready ?? false;
  const activeLabel =
    status?.activeProvider && status?.activeModel
      ? `${status.activeProvider} / ${status.activeModel}`
      : `${status?.primaryProvider ?? "google"} / ${status?.primaryModel ?? "gemini-2.5-flash"}`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-zinc-200 bg-[#FAF8F5] px-4 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={
            ready
              ? "inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-[#DCFCE7] px-2.5 py-0.5 font-semibold text-[#14532D]"
              : "inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-900"
          }
        >
          {ready ? (
            <Sparkles className="h-3.5 w-3.5 text-[#16A34A]" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
          )}
          {ready ? "Genie Model Ready" : "API Key Pending"}
        </span>

        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-zinc-800">
          <Cpu className="h-3.5 w-3.5 text-zinc-500" />
          {activeLabel}
        </span>

        <span className="hidden rounded-lg border border-zinc-200 bg-white px-2 py-0.5 text-[11px] text-zinc-600 sm:inline-flex">
          {status?.registeredTools.length ?? 8} Tools · SSE Streaming · Structured JSON
        </span>
      </div>

      {lastUsage ? (
        <div className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-2.5 py-1 font-mono text-[11px] text-zinc-700 tabular-nums">
          <Zap className="h-3 w-3 text-[#16A34A]" />
          <span>{lastUsage.totalTokens.toLocaleString()} tok</span>
          <span className="text-zinc-300">|</span>
          <span>${lastUsage.estimatedCostUsd.toFixed(5)}</span>
        </div>
      ) : (
        <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
          maxSteps={status?.maxSteps ?? 8} · temp={status?.temperature ?? 0.2}
        </span>
      )}
    </div>
  );
}
