'use client';

import React, { useState } from "react";
import { Check, Copy, Plug, ShieldCheck, Terminal } from "lucide-react";
import { MCP_TOOL_CATALOG_NAMES, type McpServerInfoResponse } from "@twiggy/contracts";

/**
 * Step 7.1 — Developer Centre Remote MCP Server Status & Client Connection Card.
 * Displays live Streamable HTTP transport metadata, Bearer JWT auth instructions,
 * copyable Claude Desktop / Cursor / MCP Inspector config, and all 8 registered tools.
 */
export function McpServerStatusCard({
  mcpUrl = "http://localhost:4000/mcp",
  info,
}: {
  mcpUrl?: string;
  info?: McpServerInfoResponse | null;
}) {
  const [copied, setCopied] = useState(false);

  const clientConfigJson = JSON.stringify(
    {
      mcpServers: {
        "twiggy-genie": {
          url: mcpUrl,
          transport: "streamable-http",
          headers: {
            Authorization: "Bearer <YOUR_TWIGGY_BEARER_TOKEN>",
          },
        },
      },
    },
    null,
    2,
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(clientConfigJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  const tools = info?.tools ?? [...MCP_TOOL_CATALOG_NAMES];

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#14532D]">
            <Plug className="h-3.5 w-3.5 text-[#16A34A]" />
            Remote MCP · Streamable HTTP
          </span>
          <h2 className="mt-2 text-base font-bold text-zinc-900">
            {info?.name ?? "twiggy-genie-mcp"}{" "}
            <span className="text-xs font-medium text-zinc-500">
              v{info?.version ?? "1.0.0"} · MCP {info?.protocolVersion ?? "2025-03-26"}
            </span>
          </h2>
          <p className="mt-0.5 font-mono text-xs text-zinc-600">{mcpUrl}</p>
        </div>

        <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#14532D]">
          <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
          Bearer JWT · Stateless Per-User Isolation
        </span>
      </div>

      {/* 8 Registered Tools */}
      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Registered Tools ({tools.length})
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {tools.map((tool) => (
            <span
              key={tool}
              className="rounded-lg border border-zinc-200 bg-[#FAF8F5] px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-800"
            >
              {tool}
            </span>
          ))}
        </div>
      </div>

      {/* External MCP Client Configuration Snippet */}
      <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-950 p-3.5 text-zinc-100">
        <div className="flex items-center justify-between gap-2 pb-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
            <Terminal className="h-3.5 w-3.5 text-emerald-400" />
            Claude Desktop / Cursor / MCP Inspector Config
          </span>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied" : "Copy JSON"}
          </button>
        </div>
        <pre className="overflow-x-auto text-[11px] leading-relaxed text-emerald-300">
          <code>{clientConfigJson}</code>
        </pre>
      </div>

      <p className="mt-3 text-[11px] text-zinc-500">
        Obtain a fresh isolated Bearer token via{" "}
        <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-zinc-800">
          POST /api/eval/token
        </code>{" "}
        or generate a personal MCP token in <strong>Profile → Account Security</strong>. Browser
        session cookies are never accepted on <code className="font-mono">/mcp</code>.
      </p>
    </section>
  );
}
