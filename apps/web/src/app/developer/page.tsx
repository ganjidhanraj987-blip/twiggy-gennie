"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, Code2, Lock, Play, Terminal } from "lucide-react";
import type { McpServerInfoResponse } from "@twiggy/contracts";
import { AppShell, Breadcrumb, Tabs } from "../../components";
import { useAuth } from "../../components/auth/AuthProvider";
import { ApiContractExplorer } from "../../components/developer/ApiContractExplorer";
import { McpClientTestingGuide } from "../../components/developer/McpClientTestingGuide";
import { McpSecurityTestMatrix } from "../../components/developer/McpSecurityTestMatrix";
import { McpServerStatusCard } from "../../components/developer/McpServerStatusCard";
import { McpToolContractExplorer } from "../../components/developer/McpToolContractExplorer";
import { McpToolPlayground } from "../../components/developer/McpToolPlayground";
import { McpToolsCatalogue } from "../../components/developer/McpToolsCatalogue";
import { mcpApi } from "../../lib/api";

type DevTab = "playground" | "overview" | "auth" | "tools" | "integrations";

export default function DeveloperCentrePage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<DevTab>("playground");
  const [serverInfo, setServerInfo] = useState<McpServerInfoResponse | null>(null);

  useEffect(() => {
    mcpApi
      .info()
      .then(setServerInfo)
      .catch(() => undefined);
  }, []);

  return (
    <AppShell activePath="/developer" userName={user?.name ?? null}>
      <div className="space-y-6">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "MCP Developer Centre" }]} />

        <header className="rounded-twiggy-xl border border-slate-200 bg-white p-6 shadow-card">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-mint px-3 py-1 font-mono text-[11px] font-bold text-twiggy-forest">
            <Terminal className="h-3.5 w-3.5 text-twiggy-fresh" aria-hidden="true" />
            REMOTE STREAMABLE HTTP MCP · 8 COMMERCE TOOLS · LIVE PLAYGROUND
          </span>
          <h1 className="mt-2.5 text-2xl font-bold text-twiggy-charcoal">
            Twiggy Genie Developer Centre
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-slate-600">
            Test all 8 live MCP tools interactively in the dark MCP Inspector Playground, mint
            isolated Bearer tokens via <code className="font-mono">POST /api/eval/token</code>, or
            copy configs for Claude Desktop, Cursor, ChatGPT &amp; Gemini.
          </p>

          <div className="mt-4">
            <Tabs
              activeId={tab}
              onChange={setTab}
              tabs={[
                {
                  id: "playground",
                  label: "Live MCP Playground",
                  icon: <Play className="h-3.5 w-3.5" />,
                  badge: 8,
                },
                {
                  id: "overview",
                  label: "MCP Overview",
                  icon: <Terminal className="h-3.5 w-3.5" />,
                },
                {
                  id: "auth",
                  label: "Authentication & Security",
                  icon: <Lock className="h-3.5 w-3.5" />,
                },
                {
                  id: "tools",
                  label: "Tool & API Contracts",
                  icon: <Code2 className="h-3.5 w-3.5" />,
                },
                {
                  id: "integrations",
                  label: "Client Integrations",
                  icon: <BookOpen className="h-3.5 w-3.5" />,
                },
              ]}
            />
          </div>
        </header>

        {/* Chat 4: Live Interactive Dark MCP Inspector Playground */}
        {tab === "playground" && (
          <div className="space-y-6">
            <McpToolPlayground />
            <McpToolsCatalogue />
          </div>
        )}

        {/* G1: MCP Overview */}
        {tab === "overview" && (
          <div className="space-y-6">
            <McpServerStatusCard info={serverInfo} />
            <McpToolsCatalogue />
          </div>
        )}

        {/* G2: Authentication Guide & 9-Vector Security Matrix */}
        {tab === "auth" && (
          <div className="space-y-6">
            <McpServerStatusCard info={serverInfo} />
            <McpSecurityTestMatrix />
          </div>
        )}

        {/* G3: Tool Documentation & 79-Operation Commerce API Explorer */}
        {tab === "tools" && (
          <div className="space-y-6">
            <McpToolContractExplorer />
            <ApiContractExplorer />
          </div>
        )}

        {/* G4: Integration Examples (Claude Desktop, Cursor, MCP Inspector) */}
        {tab === "integrations" && <McpClientTestingGuide />}
      </div>
    </AppShell>
  );
}
