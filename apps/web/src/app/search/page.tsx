"use client";

import React, { useState } from "react";
import { Search, Sparkles } from "lucide-react";
import type { IntentExtractionResponse, RestaurantDiscoveryItem } from "@twiggy/contracts";
import {
  Alert,
  AppShell,
  Breadcrumb,
  EmptyState,
  ExtractedConstraintsBar,
  Input,
  RestaurantCard,
} from "../../components";
import { useAuth } from "../../components/auth/AuthProvider";
import { genieApi, restaurantsApi } from "../../lib/api";

export default function NaturalLanguageSearchPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState(
    "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian.",
  );
  const [extraction, setExtraction] = useState<IntentExtractionResponse | null>(null);
  const [results, setResults] = useState<RestaurantDiscoveryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      let ext: IntentExtractionResponse | null = null;
      if (user) {
        ext = await genieApi.extractIntent({ text: query.trim() });
        setExtraction(ext);
      }
      const res = await restaurantsApi.search({
        query: ext?.extracted.dish_query ?? (ext ? undefined : query.trim()),
        city: ext?.extracted.city,
        diet: ext?.extracted.diet ?? undefined,
        maxBudget:
          ext?.constraints.maxDishSubtotalForBudgetInr ?? ext?.extracted.max_budget ?? undefined,
        maxEtaMinutes: ext?.extracted.max_eta_minutes ?? undefined,
        openOnly: true,
        limit: 12,
      });
      setResults(res.restaurants);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell activePath="/restaurants" userName={user?.name ?? null}>
      <div className="space-y-6">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Natural-Language Search" }]} />

        <form
          onSubmit={runSearch}
          className="rounded-twiggy-xl border border-slate-200 bg-white p-6 shadow-card"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-mint px-3 py-1 text-xs font-semibold text-twiggy-forest">
            <Sparkles className="h-3.5 w-3.5 text-twiggy-fresh" />
            AI-Assisted Discovery
          </span>
          <h1 className="mt-2.5 text-2xl font-bold text-twiggy-charcoal">
            Search Food in Plain English or Hinglish
          </h1>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
              placeholder="e.g. Spicy veg food under ₹300 within 30 mins, no peanuts"
            />
            <button
              type="submit"
              disabled={loading}
              className="shrink-0 rounded-twiggy-sm bg-twiggy-forest px-6 py-2.5 text-xs font-semibold text-white hover:bg-twiggy-forest-hover disabled:bg-slate-300"
            >
              {loading ? "Searching..." : "Search"}
            </button>
          </div>
        </form>

        {extraction && (
          <ExtractedConstraintsBar
            extracted={extraction.extracted}
            safetyConflicts={extraction.safetyConflicts}
          />
        )}

        {error && (
          <Alert variant="danger" title="Search error">
            {error}
          </Alert>
        )}

        {results.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((r) => (
              <RestaurantCard key={r.id} restaurant={r} />
            ))}
          </div>
        ) : !loading ? (
          <EmptyState
            title="Run a search to discover matching restaurants"
            description="Enter a natural-language craving with budget, ETA, spice, or allergen constraints."
          />
        ) : null}
      </div>
    </AppShell>
  );
}
