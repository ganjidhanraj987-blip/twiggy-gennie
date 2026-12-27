'use client';

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Flame, ShieldCheck, Sparkles, UtensilsCrossed, XCircle } from "lucide-react";
import { resolveDishImage } from "../../design-system";
import { TwiggyImage } from "../media/TwiggyImage";

const SHOWCASE_DISHES = [
  { name: "Hyderabadi Chicken Biryani", cuisine: "Biryani", note: "Saffron slow-cooked dum rice" },
  { name: "Mysore Masala Dosa", cuisine: "South Indian", note: "Crisp red-chutney roast dosa" },
  { name: "Paneer Butter Masala", cuisine: "North Indian", note: "Velvety tomato-cashew gravy" },
  { name: "Pani Puri", cuisine: "Street Food", note: "Mint-tamarind spiced crunch" },
  { name: "Gulab Jamun", cuisine: "Desserts", note: "Warm cardamom rose mithai" },
  { name: "Prawn Curry", cuisine: "Seafood", note: "Coastal coconut masala simmer" },
] as const;

const LOADING_PHASES = [
  "Syncing 120 verified partner kitchens across 6 cities",
  "Indexing 3,000 real-photo dishes & live stock",
  "Activating PolicyEngine dietary & allergen shields",
  "Calculating deterministic Haversine delivery ETAs",
] as const;

const QUICK_TRIVIA = [
  {
    q: "What gives Hyderabadi Dum Biryani its signature aroma?",
    options: ["Saffron & sealed steam cooking", "Deep frying the rice", "Adding tomato ketchup"],
    answerIdx: 0,
    fact: "Dum pukht seals the handi with dough so rice and spices steam together gently.",
  },
  {
    q: "Which lentil is the crispy base of South Indian Medu Vada?",
    options: ["Urad dal (black gram)", "Green peas", "Cornmeal"],
    answerIdx: 0,
    fact: "Whipped urad dal batter traps air, giving Medu Vada its fluffy interior and crisp shell.",
  },
  {
    q: "In Twiggy Genie, what happens above Rs 2,000 order totals?",
    options: ["Auto-placed silently", "Requires renewed explicit confirmation", "Discounts by 50%"],
    answerIdx: 1,
    fact: "PolicyEngine strictly enforces renewed explicit approval whenever total exceeds Rs 2,000.",
  },
  {
    q: "Why does Twiggy distinguish Jain from regular Vegetarian?",
    options: ["Same thing", "Jain excludes root vegetables like onion & garlic", "Jain only allows desserts"],
    answerIdx: 1,
    fact: "Regular veg dishes can contain onion or garlic, so Jain orders require explicit jainFriendly=true.",
  },
] as const;

export interface TwiggyCinematicLoaderProps {
  title?: string;
  subtitle?: string;
  compact?: boolean;
  showTrivia?: boolean;
}

export function TwiggyCinematicLoader({
  title = "Preparing your culinary experience",
  subtitle = "Grounding live kitchen menus, safety rules, and real-time ETAs",
  compact = false,
  showTrivia = true,
}: TwiggyCinematicLoaderProps) {
  const [dishIdx, setDishIdx] = useState(0);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [progress, setProgress] = useState(18);
  const [triviaIdx, setTriviaIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    const dishTimer = setInterval(() => {
      setDishIdx((prev) => (prev + 1) % SHOWCASE_DISHES.length);
    }, 2200);
    const phaseTimer = setInterval(() => {
      setPhaseIdx((prev) => (prev + 1) % LOADING_PHASES.length);
    }, 1700);
    const progTimer = setInterval(() => {
      setProgress((prev) => (prev >= 94 ? 28 : prev + 7));
    }, 420);

    return () => {
      clearInterval(dishTimer);
      clearInterval(phaseTimer);
      clearInterval(progTimer);
    };
  }, []);

  const currentDish = SHOWCASE_DISHES[dishIdx] ?? SHOWCASE_DISHES[0];
  const dishVisual = resolveDishImage(currentDish.name, currentDish.cuisine);
  const trivia = QUICK_TRIVIA[triviaIdx] ?? QUICK_TRIVIA[0];

  const handleAnswer = (idx: number) => {
    if (picked !== null) return;
    setPicked(idx);
    if (idx === trivia.answerIdx) {
      setStreak((s) => s + 1);
    } else {
      setStreak(0);
    }
    setTimeout(() => {
      setPicked(null);
      setTriviaIdx((prev) => (prev + 1) % QUICK_TRIVIA.length);
    }, 2200);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={
        compact
          ? "relative overflow-hidden rounded-twiggy-xl border border-slate-800 twiggy-aurora-dark p-6 text-white shadow-popover"
          : "relative flex min-h-[72vh] w-full items-center justify-center overflow-hidden rounded-twiggy-xl border border-slate-800 twiggy-aurora-dark p-6 text-white shadow-popover sm:p-10"
      }
    >
      <div className="mx-auto grid w-full max-w-5xl items-center gap-8 lg:grid-cols-12">
        <div className="flex flex-col items-center lg:col-span-5">
          <div className="relative flex h-60 w-60 items-center justify-center sm:h-64 sm:w-64">
            <div className="animate-twiggy-orbit absolute inset-0 rounded-full border border-dashed border-emerald-400/40">
              <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-emerald-400 shadow-[0_0_16px_#34d399]" />
              <span className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-orange-400 shadow-[0_0_14px_#fb923c]" />
            </div>

            <div className="animate-twiggy-orbit-reverse absolute inset-5 rounded-full border border-orange-400/35">
              <span className="absolute left-0 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400 shadow-[0_0_12px_#38bdf8]" />
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentDish.name}
                initial={{ opacity: 0, scale: 0.86, rotate: -4 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.9, rotate: 4 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="relative h-40 w-40 overflow-hidden rounded-full border-4 border-white/20 shadow-2xl"
              >
                <TwiggyImage
                  visual={dishVisual}
                  fill
                  sizes="180px"
                  className="h-full w-full"
                />
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-3 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/35 bg-orange-500/15 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-orange-200">
              <UtensilsCrossed className="h-3 w-3" aria-hidden="true" />
              {currentDish.cuisine}
            </span>
            <p className="mt-1.5 text-sm font-extrabold text-white">{currentDish.name}</p>
            <p className="text-[11px] text-slate-400">{currentDish.note}</p>
          </div>
        </div>

        <div className="space-y-5 lg:col-span-7">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <Sparkles className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
              Twiggy Genie Neural Engine
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">{subtitle}</p>
          </div>

          <div className="rounded-twiggy-lg border border-slate-700/80 bg-slate-950/75 p-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-semibold text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                {LOADING_PHASES[phaseIdx]}
              </span>
              <span className="font-mono text-xs font-bold text-orange-300 tabular-nums">
                {progress}%
              </span>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <motion.div
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="h-full rounded-full twiggy-neural-beam"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-[10px] text-slate-400">
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                PolicyEngine Active
              </span>
              <span>| 120 Kitchens</span>
              <span>| 3,000 Dishes</span>
              <span>| Streamable HTTP MCP</span>
            </div>
          </div>

          {showTrivia && (
            <div className="rounded-twiggy-lg border border-slate-700/80 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-300">
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  Quick Bite Trivia While Loading
                </span>
                {streak > 0 && (
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300 tabular-nums">
                    Streak: {streak}
                  </span>
                )}
              </div>

              <p className="mt-2 text-xs font-bold text-white sm:text-sm">{trivia.q}</p>

              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {trivia.options.map((opt, idx) => {
                  const isCorrect = idx === trivia.answerIdx;
                  const isChosen = picked === idx;
                  let cls =
                    "rounded-twiggy-sm border border-slate-700 bg-slate-950/70 px-3 py-2 text-left text-[11px] font-semibold text-slate-200 transition hover:border-orange-400/60 hover:bg-slate-800";
                  if (picked !== null) {
                    if (isCorrect) {
                      cls =
                        "rounded-twiggy-sm border border-emerald-400 bg-emerald-500/20 px-3 py-2 text-left text-[11px] font-bold text-emerald-200";
                    } else if (isChosen) {
                      cls =
                        "rounded-twiggy-sm border border-rose-400 bg-rose-500/20 px-3 py-2 text-left text-[11px] font-bold text-rose-200";
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleAnswer(idx)}
                      className={cls}
                    >
                      <span className="flex items-center justify-between gap-1.5">
                        <span>{opt}</span>
                        {picked !== null && isCorrect && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        )}
                        {picked !== null && isChosen && !isCorrect && (
                          <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {picked !== null && (
                <p className="mt-2.5 text-[11px] leading-relaxed text-emerald-200">
                  {trivia.fact}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
