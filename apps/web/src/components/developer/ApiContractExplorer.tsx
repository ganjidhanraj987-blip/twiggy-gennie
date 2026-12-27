"use client";

import React, { useMemo, useState } from "react";
import { Code2, FileJson, Globe, Lock, ShieldCheck } from "lucide-react";
import { COMMERCE_API_ENDPOINTS } from "@twiggy/contracts";

const DOMAINS = ["All", "Restaurants", "Delivery", "Cart", "Orders", "Policy", "System"] as const;

export function ApiContractExplorer({ baseUrl = "http://localhost:4000" }: { baseUrl?: string }) {
  const [domain, setDomain] = useState<(typeof DOMAINS)[number]>("All");
  const [mandatoryOnly, setMandatoryOnly] = useState(false);

  const items = useMemo(
    () =>
      COMMERCE_API_ENDPOINTS.filter((ep) => {
        if (domain !== "All" && ep.domain !== domain) return false;
        if (mandatoryOnly && !ep.mandatoryStep56) return false;
        return true;
      }),
    [domain, mandatoryOnly],
  );

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#14532D]">
            <Code2 className="h-3.5 w-3.5" />
            Commerce API v1.0.0
          </span>
          <h1 className="mt-2 text-xl font-bold text-zinc-900">Twiggy Commerce API Contract</h1>
        </div>
        <a
          href={`${baseUrl}/api/openapi.json`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-[#14532D] px-4 py-2.5 text-sm font-semibold text-white"
        >
          <FileJson className="h-4 w-4" />
          OpenAPI 3.1 JSON
        </a>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {DOMAINS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDomain(d)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                domain === d
                  ? "bg-[#14532D] text-white"
                  : "border border-zinc-200 bg-white text-zinc-700"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-zinc-700">
          <input
            type="checkbox"
            checked={mandatoryOnly}
            onChange={(e) => setMandatoryOnly(e.target.checked)}
          />
          11 mandatory Step 5.6 endpoints only
        </label>
      </div>

      <div className="space-y-3">
        {items.map((ep) => (
          <article key={ep.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-zinc-100 px-2 py-0.5 font-mono text-xs font-bold text-zinc-900">
                  {ep.method}
                </span>
                <code className="text-sm font-semibold text-zinc-900">{ep.path}</code>
                {ep.mappedMcpTool && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-medium text-[#14532D]">
                    <ShieldCheck className="h-3 w-3" />
                    MCP: {ep.mappedMcpTool}
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#FAF8F5] px-2 py-0.5 text-[11px] text-zinc-600">
                {ep.auth === "PUBLIC" || ep.auth === "OPTIONAL" ? (
                  <Globe className="h-3 w-3" />
                ) : (
                  <Lock className="h-3 w-3" />
                )}
                {ep.auth}
              </span>
            </div>
            <p className="mt-1.5 text-sm text-zinc-600">{ep.summary}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
