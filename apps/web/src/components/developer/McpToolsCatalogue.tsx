"use client";

import React, { useState } from "react";
import { BookOpen, Eye, Lock, ShieldAlert, ShieldCheck, ShoppingBag, Wrench } from "lucide-react";
import type { McpToolName } from "@twiggy/contracts";

interface ToolCardSpec {
  name: McpToolName;
  order: string;
  category: "Discovery" | "Cart" | "Checkout" | "Orders";
  access: "Read-Only" | "Stateful" | "Destructive";
  summary: string;
  guardrails: string[];
  exampleInput: Record<string, unknown>;
}

const TOOL_SPECS: ToolCardSpec[] = [
  {
    order: "01",
    name: "search_restaurants",
    category: "Discovery",
    access: "Read-Only",
    summary:
      "Search restaurants by city, cuisine, budget, rating, diet, allergens, spice & deterministic ETA.",
    guardrails: [
      "Anti-relaxation diet filter",
      "Additive union allergens",
      "Untrusted catalog _security framing",
    ],
    exampleInput: {
      city: "Hyderabad",
      diet: "veg",
      excludeAllergens: ["peanuts"],
      maxBudget: 300,
      maxEtaMinutes: 30,
      minSpiceLevel: 4,
    },
  },
  {
    order: "02",
    name: "get_menu",
    category: "Discovery",
    access: "Read-Only",
    summary:
      "Fetch category-organized menu with prices, dietary badges, honest allergen notices & spice levels.",
    guardrails: [
      "Per-user policy eligibility flags",
      "Never claims allergen-free on empty []",
      "Sanitized dish names & descriptions",
    ],
    exampleInput: { restaurantId: "R001", eligibleOnly: true, maxPrice: 300 },
  },
  {
    order: "03",
    name: "add_to_cart",
    category: "Cart",
    access: "Stateful",
    summary:
      "Add, increment, set quantity, or remove (quantity=0) a dish after PolicyEngine validation.",
    guardrails: [
      "Blocks diet/allergen/closed/unavailable traps",
      "Single-restaurant conflict lock",
      "Invalidates stale confirmations",
    ],
    exampleInput: { dishId: "D0005", quantity: 2, mode: "set" },
  },
  {
    order: "04",
    name: "view_cart",
    category: "Cart",
    access: "Read-Only",
    summary:
      "Retrieve authenticated user's cart items, server-calculated totals, Haversine ETA & validation issues.",
    guardrails: [
      "Per-user isolation (authUser.userId)",
      "Optional requestedBudget & requestedAllergens check",
    ],
    exampleInput: { requestedBudget: 300 },
  },
  {
    order: "05",
    name: "preview_order",
    category: "Checkout",
    access: "Stateful",
    summary:
      "Revalidate live cart via PolicyEngine and mint an expiring (300s) single-use confirmationId.",
    guardrails: [
      "Enforces requestedBudget unless override confirmed",
      "Flags requiresHighValueConfirm above ₹2,000",
    ],
    exampleInput: { requestedBudget: 500, budgetOverrideConfirmed: false },
  },
  {
    order: "06",
    name: "place_order",
    category: "Checkout",
    access: "Destructive",
    summary:
      "Atomically place order inside a Serializable transaction using a valid backend confirmationId.",
    guardrails: [
      "Zero-TOCTOU live-DB pricing & SHA-256 cartHash check",
      "Requires highValueConfirmed=true above ₹2,000",
      "Atomic single-use lock",
    ],
    exampleInput: { confirmationId: "conf_abc123", highValueConfirmed: false },
  },
  {
    order: "07",
    name: "track_order",
    category: "Orders",
    access: "Read-Only",
    summary:
      "Track live deterministic order status, price snapshots, persistent events & next-stage countdown.",
    guardrails: ["Owner-only access (403 cross-user)", "Atomic multi-hop catch-up persistence"],
    exampleInput: { orderId: "ord_xyz789", includeLifecycleProjection: true },
  },
  {
    order: "08",
    name: "cancel_order",
    category: "Orders",
    access: "Destructive",
    summary: "Cancel an eligible order strictly during PLACED or ACCEPTED lifecycle window.",
    guardrails: [
      "Owner-only access (403 cross-user)",
      "Live lifecycle sync blocks cancel once PREPARING+",
    ],
    exampleInput: { orderId: "ord_xyz789", reason: "Changed mind before kitchen started" },
  },
];

export function McpToolsCatalogue() {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const categories = ["All", "Discovery", "Cart", "Checkout", "Orders"];
  const visible =
    selectedCategory === "All"
      ? TOOL_SPECS
      : TOOL_SPECS.filter((t) => t.category === selectedCategory);

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#14532D]">
            <Wrench className="h-3.5 w-3.5 text-[#16A34A]" />8 Mandatory MCP Tools
          </span>
          <h2 className="mt-1.5 text-base font-bold text-zinc-900">Twiggy MCP Tool Catalogue</h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={
                selectedCategory === cat
                  ? "rounded-xl bg-[#14532D] px-3 py-1 text-xs font-semibold text-white"
                  : "rounded-xl border border-zinc-200 bg-[#FAF8F5] px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
              }
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {visible.map((tool) => (
          <article
            key={tool.name}
            className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-[#FAF8F5] p-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#14532D]">
                  <span className="rounded-md bg-[#14532D] px-1.5 py-0.5 text-[10px] text-white tabular-nums">
                    {tool.order}
                  </span>
                  {tool.name}
                </span>

                <span
                  className={
                    tool.access === "Read-Only"
                      ? "inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold text-[#14532D]"
                      : tool.access === "Destructive"
                        ? "inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-800"
                        : "inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900"
                  }
                >
                  {tool.access === "Read-Only" ? (
                    <Eye className="h-3 w-3" />
                  ) : tool.access === "Destructive" ? (
                    <ShieldAlert className="h-3 w-3" />
                  ) : (
                    <ShoppingBag className="h-3 w-3" />
                  )}
                  {tool.access}
                </span>
              </div>

              <p className="mt-2 text-xs text-zinc-700">{tool.summary}</p>

              <ul className="mt-2.5 space-y-1">
                {tool.guardrails.map((g) => (
                  <li key={g} className="flex items-start gap-1.5 text-[11px] text-zinc-600">
                    <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-[#16A34A]" />
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-3 rounded-xl bg-zinc-950 p-2.5 text-[10px] text-emerald-300">
              <div className="mb-1 flex items-center justify-between text-zinc-400">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3 w-3" />
                  Example Input
                </span>
                <span className="inline-flex items-center gap-1">
                  <Lock className="h-2.5 w-2.5" />
                  Bearer JWT
                </span>
              </div>
              <pre className="overflow-x-auto leading-relaxed">
                <code>{JSON.stringify(tool.exampleInput)}</code>
              </pre>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
