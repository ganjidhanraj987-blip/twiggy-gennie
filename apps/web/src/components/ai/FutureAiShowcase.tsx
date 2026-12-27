"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Brain,
  Flame,
  Leaf,
  Mic,
  Radio,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";

const SENSORY_MOODS = [
  {
    id: "focus",
    title: "Deep Focus Fuel",
    badge: "LOW-GI | HIGH PROTEIN",
    description: "Clean salads, millet khichdi & grilled protein bowls that keep energy steady.",
    spiceTarget: "Mild (0-2/5)",
    budgetTarget: "Under Rs 350",
    prompt: "Find a healthy high-protein bowl or millet khichdi under Rs 350",
    icon: Zap,
    accent: "from-emerald-500/25 to-teal-500/10 border-emerald-400/40",
  },
  {
    id: "monsoon",
    title: "Rainy Evening Spice",
    badge: "HOT & CRISPY",
    description: "Steaming dum biryani, spicy chaat & wok-tossed Indo-Chinese comfort plates.",
    spiceTarget: "Spicy (3-5/5)",
    budgetTarget: "Under Rs 300",
    prompt: "Order something hot and spicy under Rs 300 that arrives in 30 minutes",
    icon: Flame,
    accent: "from-orange-500/25 to-amber-500/10 border-orange-400/40",
  },
  {
    id: "sattvic",
    title: "Pure Jain Sattvic",
    badge: "STRICT JAIN GUARDRAIL",
    description:
      "Verified jainFriendly=true dishes enforced strictly in backend PolicyEngine code.",
    spiceTarget: "Balanced (1-2/5)",
    budgetTarget: "Under Rs 400",
    prompt: "Get me a light certified Jain lunch under Rs 400",
    icon: Leaf,
    accent: "from-lime-500/25 to-emerald-500/10 border-lime-400/40",
  },
  {
    id: "hinglish",
    title: "Multilingual & Voice",
    badge: "EN | HI | HINGLISH",
    description: "Speak or type naturally in Hinglish with spoken rupee and time parsing.",
    spiceTarget: "Teekha (3-4/5)",
    budgetTarget: "Dhai Sau (Rs 250)",
    prompt: "Bhai kuch teekha paneer dhai sau rupaye ke andar aadhe ghante mein mangwa do",
    icon: Mic,
    accent: "from-sky-500/25 to-indigo-500/10 border-sky-400/40",
  },
] as const;

const FUTURE_CAPABILITIES = [
  {
    icon: Brain,
    title: "Autonomous Multi-Turn Memory",
    detail: "Edits quantities, swaps dishes & remembers usuals safely",
  },
  {
    icon: ShieldCheck,
    title: "Deterministic Safety Shield",
    detail: "Veg != Jain, fail-closed allergens & >Rs 2,000 re-confirm",
  },
  {
    icon: Terminal,
    title: "Agent-to-Agent MCP Protocol",
    detail: "8 typed Streamable HTTP tools ready for Claude & Cursor",
  },
  {
    icon: Radio,
    title: "Real-Time SSE Telemetry",
    detail: "Live order stage push notifications across every screen",
  },
] as const;

export function FutureAiShowcase({ city }: { city: string }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string>(SENSORY_MOODS[0].id);
  const activeMood = SENSORY_MOODS.find((m) => m.id === selectedId) ?? SENSORY_MOODS[0];

  return (
    <section className="relative overflow-hidden rounded-twiggy-xl border border-slate-800 twiggy-aurora-dark p-6 text-white shadow-popover sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Next-Generation Agentic Food Commerce
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Sensory Mood-to-Meal AI Studio
          </h2>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
            Pick a vibe or press{" "}
            <kbd className="rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-orange-300">
              Ctrl+K
            </kbd>{" "}
            from anywhere in the app to command Twiggy Genie across 3,000 dishes in {city}.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("twiggy:open-command-palette"))}
          className="inline-flex items-center gap-2 rounded-twiggy-md border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
        >
          <Sparkles className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" />
          Open AI Command Bar (Ctrl+K)
        </button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SENSORY_MOODS.map((mood) => {
          const Icon = mood.icon;
          const isSelected = mood.id === activeMood.id;
          return (
            <motion.button
              key={mood.id}
              type="button"
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setSelectedId(mood.id)}
              className={
                isSelected
                  ? `flex flex-col justify-between rounded-card border bg-gradient-to-br ${mood.accent} p-4 text-left shadow-elevated`
                  : "flex flex-col justify-between rounded-card border border-slate-800 bg-slate-900/65 p-4 text-left transition hover:border-slate-700 hover:bg-slate-900"
              }
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-black/35 px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider text-slate-200">
                    {mood.badge}
                  </span>
                </div>
                <h3 className="mt-3 text-sm font-bold text-white">{mood.title}</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                  {mood.description}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 font-mono text-[10px] text-slate-300">
                <span>{mood.spiceTarget}</span>
                <span className="text-emerald-300">{mood.budgetTarget}</span>
              </div>
            </motion.button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-twiggy-lg border border-slate-700/80 bg-slate-950/75 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-orange-300">
            Selected Neural Prompt
          </p>
          <p className="truncate font-mono text-xs text-slate-100">
            &ldquo;{activeMood.prompt}&rdquo;
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            router.push(`/genie?prompt=${encodeURIComponent(`${activeMood.prompt} in ${city}`)}`)
          }
          className="inline-flex shrink-0 items-center gap-1.5 rounded-twiggy-sm bg-gradient-to-r from-emerald-600 to-twiggy-orange px-4 py-2 text-xs font-bold text-white shadow-card transition hover:brightness-110"
        >
          Launch in Genie AI
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-6 grid gap-3 border-t border-slate-800/80 pt-5 sm:grid-cols-2 lg:grid-cols-4">
        {FUTURE_CAPABILITIES.map((cap) => {
          const Icon = cap.icon;
          return (
            <div key={cap.title} className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold text-white">{cap.title}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{cap.detail}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
