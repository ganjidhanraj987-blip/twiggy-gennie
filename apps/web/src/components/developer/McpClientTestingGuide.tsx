"use client";

import React, { useState } from "react";
import { Check, CheckCircle2, Copy, ShieldCheck, Terminal } from "lucide-react";

type ClientTab = "inspector" | "claude" | "cursor" | "cli";

/**
 * Step 7.4 — Developer Centre External MCP Testing & Verification Guide.
 * Provides copy-ready Bearer token setup & client instructions for MCP Inspector,
 * Claude Desktop, Cursor, and Twiggy's standalone external CLI test client.
 */
export function McpClientTestingGuide({
  apiBaseUrl = "http://localhost:4000",
  mcpUrl = "http://localhost:4000/mcp",
}: {
  apiBaseUrl?: string;
  mcpUrl?: string;
}) {
  const [tab, setTab] = useState<ClientTab>("inspector");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const tokenCmd = `export TWIGGY_MCP_TOKEN=$(curl -s -X POST ${apiBaseUrl}/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Hyderabad","budget":500}' | jq -r .token)`;

  const snippets: Record<
    ClientTab,
    { title: string; subtitle: string; code: string; steps: string[] }
  > = {
    inspector: {
      title: "MCP Inspector (Official Interactive Debugger)",
      subtitle: "Test Streamable HTTP handshake, tools/list, and live PolicyEngine responses.",
      code: `npx @modelcontextprotocol/inspector \
  --transport http \
  --server-url ${mcpUrl} \
  --header "Authorization: Bearer $TWIGGY_MCP_TOKEN"`,
      steps: [
        "Run POST /api/eval/token to mint an isolated Bearer token (zero web cookies).",
        "Launch MCP Inspector with Streamable HTTP transport and the Authorization header.",
        "Confirm all 8 tools appear and test search_restaurants -> place_order -> cancel_order.",
      ],
    },
    claude: {
      title: "Claude Desktop (claude_desktop_config.json)",
      subtitle: "Connect Claude Desktop directly to Twiggy's persistent Streamable HTTP /mcp host.",
      code: JSON.stringify(
        {
          mcpServers: {
            "twiggy-genie": {
              url: mcpUrl,
              transport: "streamable-http",
              headers: { Authorization: "Bearer <YOUR_TWIGGY_BEARER_TOKEN>" },
            },
          },
        },
        null,
        2,
      ),
      steps: [
        "Add the snippet to claude_desktop_config.json and restart Claude Desktop.",
        "Ask Claude: 'Order something spicy under ₹300 in Hyderabad, no peanuts, I am veg.'",
        "Verify Claude calls search_restaurants, get_menu, add_to_cart, preview_order, and asks before place_order.",
      ],
    },
    cursor: {
      title: "Cursor IDE (.cursor/mcp.json)",
      subtitle: "Attach Twiggy Genie as a remote Streamable HTTP tool server inside Cursor.",
      code: JSON.stringify(
        {
          mcpServers: {
            "twiggy-genie": {
              type: "streamableHttp",
              url: mcpUrl,
              headers: { Authorization: "Bearer <YOUR_TWIGGY_BEARER_TOKEN>" },
            },
          },
        },
        null,
        2,
      ),
      steps: [
        "Save to .cursor/mcp.json (or Settings -> MCP Servers) with your personal/eval Bearer token.",
        "Confirm the green indicator shows 8 active Twiggy tools.",
        "Verify Cursor never needs a browser login or Genie session cookie.",
      ],
    },
    cli: {
      title: "Standalone External Test Client & Automated Suite",
      subtitle: "Run Twiggy's independent MCP SDK client & Vitest live-HTTP integration suite.",
      code: `# 1. Automated Vitest live-HTTP integration suite (no DB required)
pnpm test:mcp

# 2. Standalone external CLI client against running API + PostgreSQL
pnpm mcp:test-client -- --api-url ${apiBaseUrl} --mcp-url ${mcpUrl} --city Hyderabad --diet veg`,
      steps: [
        "Tests real official @modelcontextprotocol/sdk Client + StreamableHTTPClientTransport over TCP.",
        "Verifies 401 on missing/cookie tokens, 405 on PUT, all 8 tools & cross-user 403 isolation.",
        "Outputs structured JSON latency & pass/fail report for every tool call.",
      ],
    },
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const active = snippets[tab];

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#14532D]">
            <Terminal className="h-3.5 w-3.5 text-[#16A34A]" />
            Step 7.4 · External MCP Verification
          </span>
          <h2 className="mt-1.5 text-base font-bold text-zinc-900">
            Test Twiggy MCP Independently (Zero Web Auth Dependency)
          </h2>
        </div>

        <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#14532D]">
          <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
          Bearer Token Only
        </span>
      </div>

      {/* Step 1: Provision Standalone Bearer Token */}
      <div className="mt-4 rounded-xl border border-zinc-200 bg-[#FAF8F5] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-zinc-900">
            Step 1 · Mint an Independent Bearer Token (POST /api/eval/token)
          </p>
          <button
            type="button"
            onClick={() => void handleCopy("token", tokenCmd)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            {copiedId === "token" ? (
              <Check className="h-3 w-3 text-[#16A34A]" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            {copiedId === "token" ? "Copied" : "Copy cURL"}
          </button>
        </div>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-zinc-950 p-2.5 text-[11px] leading-relaxed text-emerald-300">
          <code>{tokenCmd}</code>
        </pre>
      </div>

      {/* Step 2: Client Tabs */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {(
          [
            ["inspector", "MCP Inspector"],
            ["claude", "Claude Desktop"],
            ["cursor", "Cursor"],
            ["cli", "Standalone Test Client"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={
              tab === key
                ? "rounded-xl bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white"
                : "rounded-xl border border-zinc-200 bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            }
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-3 rounded-2xl border border-zinc-200 bg-[#FAF8F5] p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">{active.title}</h3>
            <p className="mt-0.5 text-xs text-zinc-600">{active.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopy(tab, active.code)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            {copiedId === tab ? (
              <Check className="h-3 w-3 text-[#16A34A]" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            {copiedId === tab ? "Copied" : "Copy"}
          </button>
        </div>

        <pre className="mt-3 overflow-x-auto rounded-xl bg-zinc-950 p-3 text-[11px] leading-relaxed text-emerald-300">
          <code>{active.code}</code>
        </pre>

        <ul className="mt-3 space-y-1.5">
          {active.steps.map((s) => (
            <li key={s} className="flex items-start gap-2 text-xs text-zinc-700">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
              <span>{s}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
