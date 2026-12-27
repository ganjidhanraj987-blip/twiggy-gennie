"use client";

import React, { useState } from "react";
import { Check, Code2, Copy, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import { MCP_TOOL_CONTRACTS, type McpToolContract, type McpToolName } from "@twiggy/contracts";

/**
 * Step 7.3 — Interactive Formal MCP Tool Contract Explorer for the Developer Centre.
 * Renders all 9 mandatory contract dimensions for each of the 8 Twiggy MCP tools:
 *   Tool Name · Description · Required/Optional Parameters · Input/Output JSON Schemas ·
 *   Possible Errors · Authorization Requirements · PolicyEngine Validation
 */
export function McpToolContractExplorer({
  contracts = MCP_TOOL_CONTRACTS,
}: {
  contracts?: readonly McpToolContract[];
}) {
  const [selectedName, setSelectedName] = useState<McpToolName>(
    contracts[0]?.toolName ?? "search_restaurants",
  );
  const [activeTab, setActiveTab] = useState<"params" | "schemas" | "errors" | "security">(
    "params",
  );
  const [copied, setCopied] = useState(false);

  const selected = contracts.find((c) => c.toolName === selectedName) ?? contracts[0]!;

  const handleCopyContract = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(selected, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#14532D]">
            <Code2 className="h-3.5 w-3.5 text-[#16A34A]" />
            Formal MCP Tool Contracts (GET /mcp/contracts)
          </span>
          <h2 className="mt-1.5 text-base font-bold text-zinc-900">
            8-Tool Contract Specification Explorer
          </h2>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyContract()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[#16A34A]" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? "Copied JSON" : "Copy Tool Contract"}
        </button>
      </div>

      {/* Tool Selector Strip */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {contracts.map((c) => (
          <button
            key={c.toolName}
            type="button"
            onClick={() => setSelectedName(c.toolName)}
            className={
              selected.toolName === c.toolName
                ? "rounded-xl bg-[#14532D] px-3 py-1.5 font-mono text-xs font-semibold text-white"
                : "rounded-xl border border-zinc-200 bg-[#FAF8F5] px-3 py-1.5 font-mono text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            }
          >
            0{c.order}. {c.toolName}
          </button>
        ))}
      </div>

      {/* Selected Tool Summary */}
      <div className="mt-4 rounded-2xl border border-zinc-200 bg-[#FAF8F5] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-mono text-sm font-bold text-[#14532D]">{selected.toolName}</h3>
            <p className="mt-1 text-xs text-zinc-700">{selected.description}</p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
            <span className="rounded-full border border-emerald-200 bg-[#DCFCE7] px-2.5 py-0.5 text-[#14532D]">
              {selected.category}
            </span>
            <span className="rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-zinc-700">
              {selected.annotations.readOnlyHint
                ? "Read-Only"
                : selected.annotations.destructiveHint
                  ? "Destructive"
                  : "Stateful"}
            </span>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-b border-zinc-200 pb-3">
          {(
            [
              [
                "params",
                `Parameters (${selected.requiredParameters.length} req · ${selected.optionalParameters.length} opt)`,
              ],
              ["schemas", "Input & Output JSON Schemas"],
              ["errors", `Possible Errors (${selected.possibleErrors.length})`],
              ["security", "Auth & Policy Validation"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={
                activeTab === id
                  ? "rounded-lg bg-zinc-900 px-3 py-1 text-xs font-semibold text-white"
                  : "rounded-lg bg-white px-3 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100"
              }
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab 1: Required & Optional Parameters */}
        {activeTab === "params" && (
          <div className="mt-3 space-y-3">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wide text-zinc-600">
                Required Parameters ({selected.requiredParameters.length})
              </h4>
              {selected.requiredParameters.length === 0 ? (
                <p className="mt-1 text-xs text-zinc-500">None — all parameters are optional.</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {selected.requiredParameters.map((p) => (
                    <li
                      key={p.name}
                      className="rounded-xl border border-zinc-200 bg-white p-2.5 text-xs"
                    >
                      <span className="font-mono font-bold text-[#14532D]">{p.name}</span>{" "}
                      <span className="font-mono text-[11px] text-zinc-500">({p.type})</span>
                      <p className="mt-0.5 text-zinc-700">{p.description}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wide text-zinc-600">
                Optional Parameters ({selected.optionalParameters.length})
              </h4>
              <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                {selected.optionalParameters.map((p) => (
                  <div
                    key={p.name}
                    className="rounded-xl border border-zinc-200 bg-white p-2.5 text-xs"
                  >
                    <span className="font-mono font-semibold text-zinc-900">{p.name}</span>{" "}
                    <span className="font-mono text-[11px] text-zinc-500">({p.type})</span>
                    <p className="mt-0.5 text-[11px] text-zinc-600">{p.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Input & Output JSON Schemas */}
        {activeTab === "schemas" && (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl bg-zinc-950 p-3 text-[11px] text-emerald-300">
              <div className="mb-1.5 font-semibold text-zinc-300">Input JSON Schema</div>
              <pre className="max-h-72 overflow-auto leading-relaxed">
                <code>{JSON.stringify(selected.inputSchema, null, 2)}</code>
              </pre>
            </div>
            <div className="rounded-xl bg-zinc-950 p-3 text-[11px] text-sky-300">
              <div className="mb-1.5 font-semibold text-zinc-300">Output Envelope JSON Schema</div>
              <pre className="max-h-72 overflow-auto leading-relaxed">
                <code>{JSON.stringify(selected.outputSchema, null, 2)}</code>
              </pre>
            </div>
          </div>
        )}

        {/* Tab 3: Possible Errors */}
        {activeTab === "errors" && (
          <div className="mt-3 space-y-2">
            {selected.possibleErrors.map((err) => (
              <div
                key={err.code}
                className="rounded-xl border border-rose-200 bg-white p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono font-bold text-rose-800">
                    <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                    {err.code}
                  </span>
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 tabular-nums">
                    HTTP {err.httpStatus} · {err.retryable ? "Retryable" : "Non-Retryable"}
                  </span>
                </div>
                <p className="mt-1 text-zinc-700">{err.trigger}</p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  <strong>Recovery:</strong> {err.recoveryHint}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Tab 4: Authorization & Policy Validation */}
        {activeTab === "security" && (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-zinc-200 bg-white p-3.5 text-xs">
              <div className="inline-flex items-center gap-1.5 font-bold text-zinc-900">
                <Lock className="h-3.5 w-3.5 text-[#16A34A]" />
                Authorization Requirements
              </div>
              <ul className="mt-2 space-y-1 text-zinc-700">
                <li>
                  <strong>Scheme:</strong> {selected.authorization.scheme} (
                  {selected.authorization.algorithm})
                </li>
                <li>
                  <strong>Accepted Tokens:</strong>{" "}
                  {selected.authorization.acceptedTokenTypes.join(", ")}
                </li>
                <li>
                  <strong>Browser Cookies:</strong> Rejected (401)
                </li>
                <li>
                  <strong>Ownership Scope:</strong> {selected.authorization.ownershipScope}
                </li>
                <li>
                  <strong>Cross-User Violation:</strong>{" "}
                  {selected.authorization.crossUserAccessError}
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-3.5 text-xs">
              <div className="inline-flex items-center gap-1.5 font-bold text-[#14532D]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                Backend PolicyEngine Validation
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {selected.policyValidation.policyEngineValidators.map((v) => (
                  <span
                    key={v}
                    className="rounded-md bg-[#DCFCE7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#14532D]"
                  >
                    {v}
                  </span>
                ))}
              </div>
              <ul className="mt-2.5 space-y-1 text-[11px] text-zinc-700">
                {selected.policyValidation.guardrails.map((g) => (
                  <li key={g}>• {g}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
