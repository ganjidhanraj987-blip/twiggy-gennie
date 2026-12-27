"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  Code2,
  Compass,
  LayoutDashboard,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { formatInr, resolveDishImage } from "../../design-system";
import { dishesApi, type CatalogDishItem } from "../../lib/api";
import { TwiggyImage } from "../media/TwiggyImage";

const QUICK_ROUTES = [
  {
    label: "Open Genie AI Workspace",
    href: "/genie",
    desc: "Multimodal chat, voice, Hinglish & live cart",
    icon: Bot,
  },
  {
    label: "Browse All 3,000 Dishes",
    href: "/dishes",
    desc: "Real food photos, filters & instant add",
    icon: UtensilsCrossed,
  },
  {
    label: "Explore 120 Kitchens",
    href: "/restaurants",
    desc: "6 Indian cities with deterministic ETA",
    icon: Compass,
  },
  {
    label: "Start Group Ordering Room",
    href: "/group",
    desc: "Share invite link & split cart bills",
    icon: Users,
  },
  {
    label: "MCP Inspector Playground",
    href: "/developer",
    desc: "Live 8-tool Streamable HTTP workbench",
    icon: Code2,
  },
  {
    label: "Admin Operations Console",
    href: "/admin",
    desc: "KPIs, kitchen toggles & live simulator",
    icon: LayoutDashboard,
  },
] as const;

const AI_STARTER_INTENTS = [
  "Order something spicy under Rs 300 in 30 mins, no peanuts, veg",
  "Kuch teekha paneer dhai sau rupaye ke andar mangwa do",
  "Get me a light Jain-certified lunch with zero tree nuts",
  "Best Hyderabadi biryani under Rs 400",
] as const;

export function AiCommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CatalogDishItem[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onCustomOpen = () => setOpen(true);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("twiggy:open-command-palette", onCustomOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("twiggy:open-command-palette", onCustomOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(() => {
      setSearching(true);
      dishesApi
        .list({ q: trimmed, limit: 6 })
        .then((res) => {
          const seenPalette = new Set<string>();
          const unique = res.dishes.filter((d) => {
            const base = d.name
              .replace(/\s*\((regular|large|combo|special)\)\s*$/i, "")
              .trim()
              .toLowerCase();
            const key = `${d.restaurant.id}::${base}`;
            if (seenPalette.has(key)) return false;
            seenPalette.add(key);
            return true;
          });
          setResults(unique);
        })
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [open, query]);

  const launchGenie = (promptText: string) => {
    setOpen(false);
    setQuery("");
    router.push(`/genie?prompt=${encodeURIComponent(promptText)}`);
  };

  const navigateTo = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[80] flex items-start justify-center bg-slate-950/65 px-4 pt-[10vh] backdrop-blur-md"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Twiggy Genie AI Command Palette"
            initial={{ opacity: 0, y: -18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-twiggy-xl twiggy-glass-dark text-white"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (query.trim()) launchGenie(query.trim());
              }}
              className="flex items-center gap-3 border-b border-slate-700/80 px-4 py-3.5"
            >
              <Sparkles className="h-5 w-5 shrink-0 text-orange-400" aria-hidden="true" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask Genie anything or search 3,000 dishes (e.g. spicy dosa under 250)..."
                className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
              {query.trim() && (
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center gap-1 rounded-twiggy-sm bg-twiggy-orange px-3 py-1.5 text-xs font-bold text-white hover:bg-twiggy-orange-hover"
                >
                  Ask Genie
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close command palette"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            <div className="max-h-[62vh] space-y-5 overflow-y-auto p-4">
              {query.trim().length >= 2 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      Live Catalog Matches ({results.length})
                    </span>
                    {searching && <span className="text-slate-400">Searching 3,000 dishes...</span>}
                  </div>

                  {results.length > 0 ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {results.map((dish) => (
                        <button
                          key={dish.id}
                          type="button"
                          onClick={() =>
                            launchGenie(
                              `Order ${dish.name} from ${dish.restaurant.name} in ${dish.restaurant.city}`,
                            )
                          }
                          className="flex items-center gap-3 rounded-twiggy-md border border-slate-700/80 bg-slate-900/75 p-2.5 text-left transition hover:border-orange-400/60 hover:bg-slate-800/90"
                        >
                          <div className="relative h-12 w-14 shrink-0 overflow-hidden rounded-lg">
                            <TwiggyImage
                              visual={resolveDishImage(dish.name, dish.restaurant.cuisine)}
                              fill
                              sizes="64px"
                              className="h-full w-full"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-white">{dish.name}</p>
                            <p className="truncate text-[11px] text-slate-400">
                              {dish.restaurant.name} | {dish.restaurant.city}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] font-bold text-emerald-300 tabular-nums">
                              {formatInr(dish.price)} | {dish.rating.toFixed(1)}/5
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    !searching && (
                      <p className="rounded-twiggy-sm border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs text-slate-400">
                        Press Enter to let Genie AI understand and search for &ldquo;{query.trim()}
                        &rdquo;.
                      </p>
                    )
                  )}
                </div>
              )}

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
                  Instant AI Prompts (English &amp; Hinglish)
                </p>
                <div className="grid gap-1.5">
                  {AI_STARTER_INTENTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => launchGenie(prompt)}
                      className="flex items-center justify-between gap-2 rounded-twiggy-sm border border-slate-800 bg-slate-900/65 px-3 py-2 text-left text-xs text-slate-200 transition hover:border-emerald-400/50 hover:bg-slate-800"
                    >
                      <span className="truncate">{prompt}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Jump To Workspace
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {QUICK_ROUTES.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.href}
                        type="button"
                        onClick={() => navigateTo(item.href)}
                        className="flex items-center gap-3 rounded-twiggy-md border border-slate-800 bg-slate-900/50 px-3 py-2.5 text-left transition hover:border-slate-600 hover:bg-slate-800"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">{item.label}</p>
                          <p className="truncate text-[10px] text-slate-400">{item.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/70 px-4 py-2 text-[10px] text-slate-400">
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                PolicyEngine Guardrails Active on Every Command
              </span>
              <span className="font-mono">ESC to close | Ctrl+K anytime</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
