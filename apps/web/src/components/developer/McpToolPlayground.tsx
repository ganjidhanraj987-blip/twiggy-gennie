"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  Check,
  Copy,
  KeyRound,
  Play,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Wrench,
} from "lucide-react";
import { DATASET_CITIES, DIET_TYPES } from "@twiggy/contracts";
import { API_BASE_URL, evalTokenApi } from "../../lib/api";

interface ToolPreset {
  name: string;
  badge: "READ-ONLY" | "STATEFUL" | "DESTRUCTIVE";
  summary: string;
  sampleArgs: Record<string, unknown>;
}

const MCP_TOOL_PRESETS: readonly ToolPreset[] = [
  {
    name: "search_restaurants",
    badge: "READ-ONLY",
    summary: "Search open kitchens by city, cuisine, diet, allergens, budget & Haversine ETA",
    sampleArgs: {
      city: "Bengaluru",
      diet: "veg",
      maxBudget: 300,
      maxEtaMinutes: 35,
      openOnly: true,
      limit: 5,
    },
  },
  {
    name: "get_menu",
    badge: "READ-ONLY",
    summary: "Fetch category-grouped menu with grounded allergen notices & policy eligibility",
    sampleArgs: { restaurantId: "R001" },
  },
  {
    name: "add_to_cart",
    badge: "STATEFUL",
    summary: "Add dish to authenticated user's cart after backend PolicyEngine validation",
    sampleArgs: { dishId: "D0001", quantity: 1 },
  },
  {
    name: "view_cart",
    badge: "READ-ONLY",
    summary: "Inspect current user cart, server-computed totals & validation issues",
    sampleArgs: {},
  },
  {
    name: "preview_order",
    badge: "STATEFUL",
    summary: "Revalidate cart & mint backend 300s expiring single-use confirmationId",
    sampleArgs: { requestedBudget: 500 },
  },
  {
    name: "place_order",
    badge: "DESTRUCTIVE",
    summary: "Atomically place order using valid unexpired confirmationId inside Serializable TX",
    sampleArgs: { confirmationId: "PASTE_CONFIRMATION_ID_FROM_PREVIEW", highValueConfirmed: false },
  },
  {
    name: "track_order",
    badge: "READ-ONLY",
    summary: "Fetch live deterministic order status & persistent lifecycle timeline",
    sampleArgs: { orderId: "PASTE_ORDER_ID" },
  },
  {
    name: "cancel_order",
    badge: "DESTRUCTIVE",
    summary: "Cancel eligible order (strictly PLACED or ACCEPTED states only)",
    sampleArgs: { orderId: "PASTE_ORDER_ID", reason: "Testing via MCP Inspector Playground" },
  },
] as const;

interface PlaygroundCallRecord {
  id: string;
  method: string;
  toolName: string;
  httpStatus: number;
  ok: boolean;
  latencyMs: number;
  timestamp: string;
  responsePreview: unknown;
}

function parseStreamableHttpPayload(contentType: string, rawText: string): unknown {
  if (contentType.includes("text/event-stream")) {
    const dataLines = rawText
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice("data:".length).trim())
      .filter(Boolean);
    const last = dataLines[dataLines.length - 1];
    if (!last) return { raw: rawText };
    try {
      return JSON.parse(last);
    } catch {
      return { raw: last };
    }
  }
  try {
    return rawText ? JSON.parse(rawText) : {};
  } catch {
    return { raw: rawText };
  }
}

/**
 * Chat 4 — Dark-Obsidian Interactive MCP Inspector Playground (inspired by MCP Inspector).
 * Connects directly to `POST /mcp` using Bearer JWT tokens (1-click `/api/eval/token` minting
 * or manual token input) — completely independent of browser session cookies.
 */
export function McpToolPlayground() {
  const [bearerToken, setBearerToken] = useState("");
  const [evalDiet, setEvalDiet] = useState<"veg" | "jain" | "eggetarian" | "nonveg">("veg");
  const [evalCity, setEvalCity] = useState<string>("Bengaluru");
  const [evalBudget, setEvalBudget] = useState<number>(500);
  const [evalAllergen, setEvalAllergen] = useState<string>("peanuts");
  const [minting, setMinting] = useState(false);

  const [selectedTool, setSelectedTool] = useState<string>("search_restaurants");
  const [argsJson, setArgsJson] = useState<string>(
    JSON.stringify(MCP_TOOL_PRESETS[0]!.sampleArgs, null, 2),
  );
  const [executing, setExecuting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [lastResponse, setLastResponse] = useState<unknown>(null);
  const [lastMeta, setLastMeta] = useState<{
    status: number;
    latencyMs: number;
    ok: boolean;
  } | null>(null);
  const [history, setHistory] = useState<PlaygroundCallRecord[]>([]);
  const [copied, setCopied] = useState(false);

  const mcpEndpoint = `${API_BASE_URL.replace(/\/$/, "")}/mcp`;

  const currentPreset = useMemo(
    () => MCP_TOOL_PRESETS.find((t) => t.name === selectedTool) ?? MCP_TOOL_PRESETS[0]!,
    [selectedTool],
  );

  const stats = useMemo(() => {
    const total = history.length;
    const errors = history.filter((h) => !h.ok).length;
    const latencies = history.map((h) => h.latencyMs).sort((a, b) => a - b);
    const avg = total > 0 ? Math.round(latencies.reduce((s, x) => s + x, 0) / total) : 0;
    const p95 = total > 0 ? latencies[Math.min(total - 1, Math.floor(total * 0.95))]! : 0;
    return { total, errors, avg, p95 };
  }, [history]);

  const handleSelectTool = (tool: ToolPreset) => {
    setSelectedTool(tool.name);
    setArgsJson(JSON.stringify(tool.sampleArgs, null, 2));
    setErrorText(null);
  };

  const handleMintEvalToken = async () => {
    setMinting(true);
    setErrorText(null);
    try {
      const allergens = evalAllergen
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await evalTokenApi.mint({
        diet: evalDiet,
        allergens,
        city: evalCity,
        budget: evalBudget,
      });
      setBearerToken(res.token);
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : "Could not reach POST /api/eval/token — ensure @twiggy/api is running.",
      );
    } finally {
      setMinting(false);
    }
  };

  const runJsonRpc = async (
    method: "tools/list" | "tools/call",
    params: Record<string, unknown>,
    label: string,
  ) => {
    setExecuting(true);
    setErrorText(null);
    const t0 = performance.now();
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      };
      if (bearerToken.trim()) {
        headers.Authorization = `Bearer ${bearerToken.trim()}`;
      }

      const res = await fetch(mcpEndpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: Date.now(),
          method,
          params,
        }),
      });
      const latencyMs = Math.max(1, Math.round(performance.now() - t0));
      const raw = await res.text();
      const parsed = parseStreamableHttpPayload(res.headers.get("content-type") ?? "", raw);
      const isRpcError = Boolean(
        typeof parsed === "object" &&
        parsed !== null &&
        ("error" in parsed ||
          (parsed as { result?: { isError?: boolean } }).result?.isError === true),
      );
      const ok = res.ok && !isRpcError;

      setLastResponse(parsed);
      setLastMeta({ status: res.status, latencyMs, ok });
      setHistory((prev) => [
        {
          id: `call_${Date.now()}`,
          method,
          toolName: label,
          httpStatus: res.status,
          ok,
          latencyMs,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
          responsePreview: parsed,
        },
        ...prev.slice(0, 14),
      ]);
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : `Failed to reach ${mcpEndpoint}. Ensure the persistent Node MCP server is running.`,
      );
    } finally {
      setExecuting(false);
    }
  };

  const handleExecuteTool = async () => {
    let parsedArgs: Record<string, unknown>;
    try {
      parsedArgs = JSON.parse(argsJson || "{}") as Record<string, unknown>;
    } catch {
      setErrorText("Arguments must be valid JSON before executing.");
      return;
    }
    await runJsonRpc("tools/call", { name: selectedTool, arguments: parsedArgs }, selectedTool);
  };

  const handleCopyResponse = () => {
    if (!lastResponse) return;
    void navigator.clipboard?.writeText(JSON.stringify(lastResponse, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section
      aria-label="Interactive MCP Inspector Playground"
      className="overflow-hidden rounded-twiggy-xl border border-slate-800 bg-[#0B1120] text-slate-100 shadow-elevated"
    >
      {/* Top Dark Obsidian Telemetry Bar (MCP Inspector Style) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0F172A] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400">
            <Terminal className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-mono text-sm font-bold text-white">Twiggy MCP Inspector</h2>
              <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                STREAMABLE HTTP
              </span>
            </div>
            <p className="font-mono text-[11px] text-slate-400">{mcpEndpoint}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] tabular-nums">
          <span className="text-slate-300">
            Calls: <strong className="text-white">{stats.total}</strong>
          </span>
          <span className="text-slate-300">
            Errors:{" "}
            <strong className={stats.errors > 0 ? "text-amber-400" : "text-emerald-400"}>
              {stats.errors}
            </strong>
          </span>
          <span className="text-slate-300">
            Avg: <strong className="text-cyan-300">{stats.avg}ms</strong>
          </span>
          <span className="text-slate-300">
            p95: <strong className="text-cyan-300">{stats.p95}ms</strong>
          </span>
          <button
            type="button"
            disabled={executing}
            onClick={() => void runJsonRpc("tools/list", {}, "tools/list")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-[11px] font-bold text-cyan-300 transition hover:bg-cyan-500/20 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${executing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            tools/list
          </button>
        </div>
      </div>

      {/* Token Provisioner Strip (1-click POST /api/eval/token OR manual Bearer JWT) */}
      <div className="border-b border-slate-800 bg-[#0D1526] px-5 py-3.5">
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="flex flex-wrap items-center gap-2 lg:col-span-7">
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-400">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              Eval Token:
            </span>
            <select
              aria-label="Eval token diet"
              value={evalDiet}
              onChange={(e) =>
                setEvalDiet(e.target.value as "veg" | "jain" | "eggetarian" | "nonveg")
              }
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
            >
              {DIET_TYPES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select
              aria-label="Eval token city"
              value={evalCity}
              onChange={(e) => setEvalCity(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
            >
              {DATASET_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              aria-label="Eval token allergens"
              value={evalAllergen}
              onChange={(e) => setEvalAllergen(e.target.value)}
              placeholder="peanuts"
              className="w-28 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-200"
            />
            <input
              type="number"
              aria-label="Eval token budget"
              value={evalBudget}
              onChange={(e) => setEvalBudget(Number(e.target.value) || 500)}
              className="w-20 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-200 tabular-nums"
            />
            <button
              type="button"
              disabled={minting}
              onClick={() => void handleMintEvalToken()}
              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              {minting ? "Minting..." : "Mint Eval Token"}
            </button>
          </div>

          <div className="flex items-center gap-2 lg:col-span-5">
            <input
              type="text"
              aria-label="MCP Bearer Token"
              value={bearerToken}
              onChange={(e) => setBearerToken(e.target.value)}
              placeholder="Paste HS256 Bearer JWT (or click Mint Eval Token)..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-cyan-200 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* 3-Column Dark Workbench: Tools Rail | Input Editor | JSON Result & Trace */}
      <div className="grid divide-y divide-slate-800 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: 8 Registered MCP Tools */}
        <div className="p-4 lg:col-span-3">
          <p className="mb-2.5 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Wrench className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />8 MCP Tools
          </p>
          <div className="space-y-1.5">
            {MCP_TOOL_PRESETS.map((tool) => {
              const active = selectedTool === tool.name;
              const badgeCls =
                tool.badge === "DESTRUCTIVE"
                  ? "bg-rose-500/20 text-rose-300"
                  : tool.badge === "STATEFUL"
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-emerald-500/20 text-emerald-300";
              return (
                <button
                  key={tool.name}
                  type="button"
                  onClick={() => handleSelectTool(tool)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left font-mono text-xs transition ${
                    active
                      ? "border border-cyan-500/50 bg-cyan-500/15 text-white"
                      : "border border-transparent text-slate-300 hover:bg-slate-800/70"
                  }`}
                >
                  <span className="truncate font-semibold">{tool.name}</span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${badgeCls}`}
                  >
                    {tool.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: JSON Arguments Editor + Execute */}
        <div className="flex flex-col justify-between p-4 lg:col-span-4">
          <div className="space-y-3">
            <div>
              <span className="font-mono text-sm font-bold text-cyan-300">
                {currentPreset.name}
              </span>
              <p className="mt-1 text-xs text-slate-400">{currentPreset.summary}</p>
            </div>

            <div>
              <label
                htmlFor="mcp-args-json"
                className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                JSON Arguments
              </label>
              <textarea
                id="mcp-args-json"
                rows={10}
                value={argsJson}
                onChange={(e) => setArgsJson(e.target.value)}
                spellCheck={false}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-emerald-300 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            {errorText && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                {errorText}
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Bearer JWT Only
            </span>
            <button
              type="button"
              disabled={executing}
              onClick={() => void handleExecuteTool()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 font-mono text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {executing ? "Executing..." : "Execute"}
            </button>
          </div>
        </div>

        {/* Right: Formatted JSON Response + Session History */}
        <div className="flex flex-col justify-between p-4 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Live Response
              </span>
              <div className="flex items-center gap-2">
                {lastMeta && (
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      lastMeta.ok
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-rose-500/20 text-rose-300"
                    }`}
                  >
                    HTTP {lastMeta.status} · {lastMeta.latencyMs}ms
                  </span>
                )}
                {lastResponse !== null && (
                  <button
                    type="button"
                    onClick={handleCopyResponse}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 font-mono text-[10px] text-slate-300 hover:border-cyan-400"
                  >
                    {copied ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copied ? "Copied" : "Copy"}
                  </button>
                )}
              </div>
            </div>

            <pre className="h-64 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-cyan-100">
              {lastResponse !== null
                ? JSON.stringify(lastResponse, null, 2)
                : '// Click "Mint Eval Token" then "Execute" to invoke any live MCP tool over Streamable HTTP /mcp.\n// Unauthenticated requests return HTTP 401 UNAUTHORIZED (try Execute without a token to verify!).'}
            </pre>
          </div>

          {history.length > 0 && (
            <div className="mt-3 border-t border-slate-800 pt-3">
              <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Activity className="h-3 w-3 text-amber-400" aria-hidden="true" />
                Session Call Trace ({history.length})
              </p>
              <div className="max-h-28 space-y-1 overflow-y-auto">
                {history.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setLastResponse(h.responsePreview);
                      setLastMeta({ status: h.httpStatus, latencyMs: h.latencyMs, ok: h.ok });
                    }}
                    className="flex w-full items-center justify-between rounded bg-slate-900/90 px-2.5 py-1 font-mono text-[10px] text-slate-300 hover:bg-slate-800"
                  >
                    <span className="truncate font-semibold text-cyan-300">{h.toolName}</span>
                    <span className="tabular-nums">
                      <span className={h.ok ? "text-emerald-400" : "text-rose-400"}>
                        {h.httpStatus}
                      </span>{" "}
                      · {h.latencyMs}ms · {h.timestamp}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
