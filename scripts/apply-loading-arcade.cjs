const fs = require("node:fs");
const path = require("node:path");

function writeFile(rel, content) {
  const full = path.resolve(rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, "utf8");
  console.log("[written] " + rel);
}

function patch(rel, fn) {
  const before = fs.readFileSync(rel, "utf8");
  const after = fn(before);
  if (before === after) {
    console.log("[skip] " + rel);
    return;
  }
  fs.writeFileSync(rel, after, "utf8");
  console.log("[patched] " + rel);
}

// 1. Add orbital & shimmer keyframes to globals.css
patch("apps/web/src/app/globals.css", (s) => {
  if (s.includes("@keyframes twiggy-orbit-spin")) return s;
  return (
    s.trimEnd() +
    `

@keyframes twiggy-orbit-spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

@keyframes twiggy-orbit-reverse {
  0% { transform: rotate(360deg); }
  100% { transform: rotate(0deg); }
}

@keyframes twiggy-shimmer-sweep {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
}

.animate-twiggy-orbit {
  animation: twiggy-orbit-spin 16s linear infinite;
}

.animate-twiggy-orbit-reverse {
  animation: twiggy-orbit-reverse 22s linear infinite;
}

.twiggy-shimmer-bar {
  position: relative;
  overflow: hidden;
}

.twiggy-shimmer-bar::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.28), transparent);
  animation: twiggy-shimmer-sweep 1.6s ease-in-out infinite;
}
`
  );
});

// 2. Create TwiggyCinematicLoader.tsx (Full-Page & Compact Loader + Quick Trivia)
writeFile(
  "apps/web/src/components/feedback/TwiggyCinematicLoader.tsx",
  `'use client';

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
                animate={{ width: \`\${progress}%\` }}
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
`
);

// 3. Create AppBootSplash.tsx (Full-Screen Cinematic Session Intro Splash)
writeFile(
  "apps/web/src/components/feedback/AppBootSplash.tsx",
  `'use client';

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ShieldCheck, Sparkles, UtensilsCrossed } from "lucide-react";
import { resolveDishImage } from "../../design-system";
import { TwiggyImage } from "../media/TwiggyImage";

const ORBIT_DISHES = [
  { name: "Hyderabadi Chicken Biryani", cuisine: "Biryani", pos: "-top-5 left-1/2 -translate-x-1/2" },
  { name: "Mysore Masala Dosa", cuisine: "South Indian", pos: "top-1/2 -right-5 -translate-y-1/2" },
  { name: "Paneer Butter Masala", cuisine: "North Indian", pos: "-bottom-5 left-1/2 -translate-x-1/2" },
  { name: "Gulab Jamun", cuisine: "Desserts", pos: "top-1/2 -left-5 -translate-y-1/2" },
] as const;

const SPLASH_KEY = "twiggy_genie_boot_splash_seen_v1";

export function AppBootSplash() {
  const [visible, setVisible] = useState(false);
  const [pct, setPct] = useState(0);

  useEffect(() => {
    const startSplash = () => {
      setVisible(true);
      setPct(8);
    };

    try {
      if (!sessionStorage.getItem(SPLASH_KEY)) {
        sessionStorage.setItem(SPLASH_KEY, "1");
        startSplash();
      }
    } catch {
      // ignore storage restrictions
    }

    const onReplay = () => startSplash();
    window.addEventListener("twiggy:replay-splash", onReplay);
    return () => window.removeEventListener("twiggy:replay-splash", onReplay);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const stepTimer = setInterval(() => {
      setPct((prev) => {
        if (prev >= 100) return 100;
        return Math.min(100, prev + 14);
      });
    }, 170);

    const doneTimer = setTimeout(() => {
      setVisible(false);
    }, 1750);

    return () => {
      clearInterval(stepTimer);
      clearTimeout(doneTimer);
    };
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04, filter: "blur(8px)" }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center twiggy-aurora-dark px-6 text-white"
        >
          <div className="relative flex h-56 w-56 items-center justify-center sm:h-64 sm:w-64">
            <div className="animate-twiggy-orbit absolute inset-0 rounded-full border border-emerald-400/35">
              {ORBIT_DISHES.map((d) => (
                <div
                  key={d.name}
                  className={\`absolute \${d.pos} h-14 w-14 overflow-hidden rounded-full border-2 border-white/30 shadow-elevated\`}
                >
                  <TwiggyImage
                    visual={resolveDishImage(d.name, d.cuisine)}
                    fill
                    sizes="64px"
                    className="h-full w-full"
                  />
                </div>
              ))}
            </div>

            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
              className="flex h-24 w-24 flex-col items-center justify-center rounded-full border border-emerald-400/50 bg-slate-950/90 shadow-[0_0_40px_rgba(22,163,74,0.35)]"
            >
              <Sparkles className="h-7 w-7 text-orange-400" aria-hidden="true" />
              <span className="mt-1 font-mono text-[10px] font-extrabold tracking-widest text-emerald-300">
                GENIE
              </span>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="mt-8 w-full max-w-md text-center"
          >
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-orange-300">
              AI-Native Food Commerce
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Twiggy Genie
            </h1>
            <p className="mt-1.5 text-xs text-slate-300">
              120 Partner Kitchens | 3,000 Verified Dishes | PolicyEngine Protected
            </p>

            <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <motion.div
                animate={{ width: \`\${pct}%\` }}
                transition={{ duration: 0.18 }}
                className="h-full rounded-full twiggy-neural-beam"
              />
            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {pct < 50 ? "Warming kitchens & MCP..." : "Ready to serve"}
              </span>
              <span className="font-mono font-bold text-white tabular-nums">{pct}%</span>
            </div>

            <button
              type="button"
              onClick={() => setVisible(false)}
              className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
            >
              <UtensilsCrossed className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" />
              Enter Now
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
`
);

// 4. Create WaitTimeArcade.tsx (Interactive Chef's Catch Mini-Game + Spice IQ Trivia)
writeFile(
  "apps/web/src/components/feedback/WaitTimeArcade.tsx",
  `'use client';

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Award,
  CheckCircle2,
  Flame,
  Gamepad2,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";

interface FallingToken {
  id: number;
  label: string;
  kind: "safe" | "bonus" | "allergen";
  points: number;
  xPct: number;
  yPct: number;
  speed: number;
}

const SAFE_ITEMS = [
  { label: "Saffron Biryani", kind: "safe" as const, points: 10 },
  { label: "Masala Dosa", kind: "safe" as const, points: 10 },
  { label: "Jain Pulao", kind: "bonus" as const, points: 25 },
  { label: "Fresh Mint", kind: "safe" as const, points: 10 },
  { label: "Cardamom Chai", kind: "bonus" as const, points: 20 },
  { label: "Crispy Idli", kind: "safe" as const, points: 10 },
];

const HAZARD_ITEMS = [
  { label: "Peanut Trap", kind: "allergen" as const, points: -15 },
  { label: "Closed Kitchen", kind: "allergen" as const, points: -15 },
  { label: "Prompt Injection", kind: "allergen" as const, points: -20 },
];

const LOUNGE_TRIVIA = [
  {
    q: "Which spice makes Mysore Masala Dosa red chutney distinctively fiery?",
    options: ["Byadgi red chillies & garlic", "Black pepper only", "Cinnamon bark"],
    answerIdx: 0,
    detail: "Karnataka Byadgi chillies add deep crimson color and rich warmth without harsh bitterness.",
  },
  {
    q: "What makes Pav Bhaji butter melt so richly on a street tawa?",
    options: ["Cold water splash", "High-heat iron tawa mashing", "Freezing the bhaji"],
    answerIdx: 1,
    detail: "Continuous mashing on a seasoned flat iron tawa emulsifies spiced vegetables with butter.",
  },
  {
    q: "How does Twiggy Genie compute delivery ETA deterministically?",
    options: ["Random guess", "Max parallel prep time + Haversine travel time", "Sum of all dish prep times"],
    answerIdx: 1,
    detail: "Kitchen stations cook dishes in parallel, so ETA uses max(prepMinutes) plus distance travel.",
  },
  {
    q: "What is the main sweetener in traditional Peanut Chikki?",
    options: ["Caramelized jaggery (gur)", "Maple syrup", "Honey only"],
    answerIdx: 0,
    detail: "Slow-melted jaggery binds roasted peanuts into crisp, iron-rich winter brittle.",
  },
  {
    q: "How long is a Twiggy backend checkout confirmationId valid?",
    options: ["300 seconds (5 minutes)", "24 hours", "Forever"],
    answerIdx: 0,
    detail: "Every confirmationId expires in 300 seconds and invalidates immediately if cart contents change.",
  },
  {
    q: "Which cooking vessel inspired the name Kadai Paneer?",
    options: ["Heavy deep Indian wok (kadhai)", "Clay tandoor oven", "Bamboo steamer"],
    answerIdx: 0,
    detail: "Freshly pounded coriander and dried chillies are tossed over high flame inside a heavy kadhai.",
  },
] as const;

const HIGH_SCORE_KEY = "twiggy_wait_arcade_best_v1";

export function WaitTimeArcade({
  contextLabel = "Play while your kitchen prepares your meal",
}: {
  contextLabel?: string;
}) {
  const [tab, setTab] = useState<"game" | "trivia">("game");

  const [playing, setPlaying] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [tokens, setTokens] = useState<FallingToken[]>([]);
  const [feedback, setFeedback] = useState<string>("Tap safe dishes & bonuses. Dodge red policy traps!");
  const nextIdRef = useRef(1);

  const [qIdx, setQIdx] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [triviaScore, setTriviaScore] = useState(0);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(HIGH_SCORE_KEY) || "0");
      if (Number.isFinite(saved) && saved > 0) setBestScore(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  const startGame = useCallback(() => {
    setScore(0);
    setCombo(0);
    setTimeLeft(30);
    setTokens([]);
    setFeedback("Catch safe dishes! Avoid red allergen & injection traps.");
    setPlaying(true);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPlaying(false);
          setFeedback("Round complete! Tap Play Again to beat your best score.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [playing]);

  useEffect(() => {
    if (score > bestScore) {
      setBestScore(score);
      try {
        localStorage.setItem(HIGH_SCORE_KEY, String(score));
      } catch {
        // ignore storage errors
      }
    }
  }, [score, bestScore]);

  useEffect(() => {
    if (!playing) return;

    const spawnTimer = setInterval(() => {
      const isHazard = Math.random() < 0.3;
      const pool = isHazard ? HAZARD_ITEMS : SAFE_ITEMS;
      const picked = pool[Math.floor(Math.random() * pool.length)]!;
      const token: FallingToken = {
        id: nextIdRef.current++,
        label: picked.label,
        kind: picked.kind,
        points: picked.points,
        xPct: 8 + Math.random() * 68,
        yPct: -10,
        speed: isHazard ? 3.2 + Math.random() * 1.4 : 2.6 + Math.random() * 1.5,
      };
      setTokens((prev) => [...prev.slice(-9), token]);
    }, 680);

    const moveTimer = setInterval(() => {
      setTokens((prev) =>
        prev
          .map((item) => ({ ...item, yPct: item.yPct + item.speed }))
          .filter((item) => item.yPct < 104),
      );
    }, 55);

    return () => {
      clearInterval(spawnTimer);
      clearInterval(moveTimer);
    };
  }, [playing]);

  const handleCatch = (token: FallingToken) => {
    setTokens((prev) => prev.filter((t) => t.id !== token.id));
    if (token.kind === "allergen") {
      setCombo(0);
      setScore((s) => Math.max(0, s + token.points));
      setFeedback(\`Blocked \${token.label}! Watch out for policy traps (\${token.points} pts).\`);
    } else {
      const nextCombo = combo + 1;
      const bonus = nextCombo >= 3 ? 5 : 0;
      const gained = token.points + bonus;
      setCombo(nextCombo);
      setScore((s) => s + gained);
      setFeedback(
        bonus > 0
          ? \`+\${gained} pts! \${nextCombo}x Combo on \${token.label}!\`
          : \`+\${gained} pts! Caught \${token.label}.\`,
      );
    }
  };

  const currentTrivia = LOUNGE_TRIVIA[qIdx] ?? LOUNGE_TRIVIA[0];
  const handleTriviaPick = (idx: number) => {
    if (chosen !== null) return;
    setChosen(idx);
    if (idx === currentTrivia.answerIdx) {
      setTriviaScore((s) => s + 1);
    }
  };

  return (
    <section className="overflow-hidden rounded-twiggy-xl border border-slate-800 twiggy-aurora-dark p-5 text-white shadow-popover">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/35 bg-orange-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-orange-300">
            <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
            Interactive Wait Lounge
          </span>
          <h3 className="mt-1.5 text-base font-extrabold text-white">
            Zero-Boredom Kitchen Arcade
          </h3>
          <p className="text-[11px] text-slate-300">{contextLabel}</p>
        </div>

        <div className="flex items-center gap-1.5 rounded-twiggy-md bg-slate-900/90 p-1">
          <button
            type="button"
            onClick={() => setTab("game")}
            className={
              tab === "game"
                ? "rounded-twiggy-sm bg-twiggy-orange px-3 py-1.5 text-xs font-bold text-white"
                : "rounded-twiggy-sm px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            }
          >
            Chef&apos;s Catch
          </button>
          <button
            type="button"
            onClick={() => setTab("trivia")}
            className={
              tab === "trivia"
                ? "rounded-twiggy-sm bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                : "rounded-twiggy-sm px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            }
          >
            Spice IQ Trivia
          </button>
        </div>
      </div>

      {tab === "game" ? (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-4 gap-2 text-center font-mono text-xs tabular-nums">
            <div className="rounded-twiggy-sm border border-slate-800 bg-slate-950/75 p-2">
              <p className="text-[10px] text-slate-400">SCORE</p>
              <p className="text-base font-extrabold text-emerald-300">{score}</p>
            </div>
            <div className="rounded-twiggy-sm border border-slate-800 bg-slate-950/75 p-2">
              <p className="text-[10px] text-slate-400">COMBO</p>
              <p className="text-base font-extrabold text-orange-300">{combo}x</p>
            </div>
            <div className="rounded-twiggy-sm border border-slate-800 bg-slate-950/75 p-2">
              <p className="text-[10px] text-slate-400">TIME</p>
              <p className="text-base font-extrabold text-sky-300">{timeLeft}s</p>
            </div>
            <div className="rounded-twiggy-sm border border-slate-800 bg-slate-950/75 p-2">
              <p className="text-[10px] text-slate-400">BEST</p>
              <p className="inline-flex items-center gap-1 text-base font-extrabold text-amber-300">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                {bestScore}
              </p>
            </div>
          </div>

          <div className="relative h-64 w-full select-none overflow-hidden rounded-twiggy-lg border border-slate-700/80 bg-slate-950/90">
            {!playing ? (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-orange-500 shadow-lg">
                  <Sparkles className="h-6 w-6 text-white" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-extrabold text-white">
                  {timeLeft === 0 ? \`Final Score: \${score} pts!\` : "Chef's Policy Catch (30s Sprint)"}
                </p>
                <p className="mt-1 max-w-xs text-[11px] text-slate-300">
                  Tap green safe dishes &amp; gold Jain bonuses for combos. Never tap red allergen or
                  prompt-injection traps!
                </p>
                <button
                  type="button"
                  onClick={startGame}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-twiggy-sm bg-twiggy-orange px-4 py-2 text-xs font-bold text-white shadow-card transition hover:bg-twiggy-orange-hover"
                >
                  {timeLeft === 0 ? (
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {timeLeft === 0 ? "Play Again" : "Start 30s Mini-Game"}
                </button>
              </div>
            ) : (
              tokens.map((tok) => (
                <motion.button
                  key={tok.id}
                  type="button"
                  whileTap={{ scale: 0.85 }}
                  onClick={() => handleCatch(tok)}
                  style={{ left: \`\${tok.xPct}%\`, top: \`\${tok.yPct}%\` }}
                  className={
                    tok.kind === "allergen"
                      ? "absolute inline-flex items-center gap-1 rounded-full border border-rose-400 bg-rose-600/90 px-3 py-1.5 text-[11px] font-bold text-white shadow-md"
                      : tok.kind === "bonus"
                        ? "absolute inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-500/95 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 shadow-md"
                        : "absolute inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-600/90 px-3 py-1.5 text-[11px] font-bold text-white shadow-md"
                  }
                >
                  {tok.kind === "allergen" ? (
                    <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Flame className="h-3 w-3" aria-hidden="true" />
                  )}
                  {tok.label}
                </motion.button>
              ))
            )}
          </div>

          <p className="text-center text-[11px] font-medium text-emerald-200">{feedback}</p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-[11px] text-slate-400">
              Question {qIdx + 1} of {LOUNGE_TRIVIA.length}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300 tabular-nums">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              Score: {triviaScore}
            </span>
          </div>

          <p className="text-sm font-bold text-white">{currentTrivia.q}</p>

          <div className="space-y-2">
            {currentTrivia.options.map((opt, idx) => {
              const isCorrect = idx === currentTrivia.answerIdx;
              const isChosen = chosen === idx;
              let cls =
                "flex w-full items-center justify-between rounded-twiggy-md border border-slate-700 bg-slate-900/80 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-200 transition hover:border-emerald-400/60 hover:bg-slate-800";
              if (chosen !== null) {
                if (isCorrect) {
                  cls =
                    "flex w-full items-center justify-between rounded-twiggy-md border border-emerald-400 bg-emerald-500/20 px-3.5 py-2.5 text-left text-xs font-bold text-emerald-200";
                } else if (isChosen) {
                  cls =
                    "flex w-full items-center justify-between rounded-twiggy-md border border-rose-400 bg-rose-500/20 px-3.5 py-2.5 text-left text-xs font-bold text-rose-200";
                }
              }
              return (
                <button key={opt} type="button" onClick={() => handleTriviaPick(idx)} className={cls}>
                  <span>{opt}</span>
                  {chosen !== null && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  )}
                  {chosen !== null && isChosen && !isCorrect && (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  )}
                </button>
              );
            })}
          </div>

          {chosen !== null && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-twiggy-md border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-100">
              <p className="flex-1">{currentTrivia.detail}</p>
              <button
                type="button"
                onClick={() => {
                  setChosen(null);
                  setQIdx((prev) => (prev + 1) % LOUNGE_TRIVIA.length);
                }}
                className="shrink-0 rounded-twiggy-sm bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
              >
                Next Question
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
`
);

// 5. Export feedback components & add Next.js App Router global loading.tsx
patch("apps/web/src/components/feedback/index.ts", (s) => {
  let out = s.trimEnd();
  for (const line of [
    'export * from "./AppBootSplash";',
    'export * from "./TwiggyCinematicLoader";',
    'export * from "./WaitTimeArcade";',
  ]) {
    if (!out.includes(line)) out += "\n" + line;
  }
  return out + "\n";
});

writeFile(
  "apps/web/src/app/loading.tsx",
  `import React from "react";
import { TwiggyCinematicLoader } from "../components/feedback/TwiggyCinematicLoader";

export default function GlobalAppLoadingPage() {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6">
      <TwiggyCinematicLoader
        title="Loading Twiggy Genie"
        subtitle="Syncing live restaurant menus, dietary safety shields, and real food photography..."
      />
    </div>
  );
}
`
);

// 6. Mount AppBootSplash in layout.tsx
patch("apps/web/src/app/layout.tsx", (s) => {
  if (s.includes("AppBootSplash")) return s;
  return s
    .replace(
      'import { FloatingGenieOrb } from "../components/ai/FloatingGenieOrb";',
      'import { FloatingGenieOrb } from "../components/ai/FloatingGenieOrb";\nimport { AppBootSplash } from "../components/feedback/AppBootSplash";'
    )
    .replace(
      "<ScrollProgressBar />",
      "<AppBootSplash />\n              <ScrollProgressBar />"
    );
});

// 7. Upgrade loading views in /dishes, /restaurants, /orders/[id] & add WaitTimeArcade to /orders + /orders/[id]
patch("apps/web/src/app/dishes/page.tsx", (s) => {
  if (s.includes("TwiggyCinematicLoader")) return s;
  return s
    .replace(
      "  Pagination,\n  ToastViewport,",
      "  Pagination,\n  ToastViewport,\n  TwiggyCinematicLoader,"
    )
    .replace(
      `        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="h-44 animate-pulse rounded-card border border-slate-200 bg-white p-4"
              />
            ))}
          </div>
        ) :`,
      `        {loading ? (
          <TwiggyCinematicLoader
            compact
            title="Curating all 3,000 verified dishes"
            subtitle="Applying your city, cuisine, diet, and price filters across 120 live kitchens..."
          />
        ) :`
    );
});

patch("apps/web/src/app/restaurants/page.tsx", (s) => {
  if (s.includes("TwiggyCinematicLoader")) return s;
  return s
    .replace(
      "  Select,\n  TwiggyImage,",
      "  Select,\n  TwiggyCinematicLoader,\n  TwiggyImage,"
    )
    .replace(
      `          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-72 animate-pulse rounded-card border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) :`,
      `          {loading ? (
            <TwiggyCinematicLoader
              compact
              title="Discovering open partner kitchens"
              subtitle="Computing real-time Haversine ETAs and dietary eligibility across 6 cities..."
            />
          ) :`
    );
});

patch("apps/web/src/app/orders/[id]/page.tsx", (s) => {
  if (s.includes("WaitTimeArcade")) return s;
  return s
    .replace(
      "  ToastViewport,\n  TwiggyImage,",
      "  ToastViewport,\n  TwiggyCinematicLoader,\n  TwiggyImage,\n  WaitTimeArcade,"
    )
    .replace(
      '<div className="h-64 animate-pulse rounded-card border border-slate-200 bg-white" />',
      '<TwiggyCinematicLoader compact title="Connecting to live order stream" subtitle="Syncing kitchen status, rider ETA, and real-time SSE timeline..." />'
    )
    .replace(
      "<OrderTimeline currentStatus={order.status} events={order.statusEvents} />",
      `<OrderTimeline currentStatus={order.status} events={order.statusEvents} />

              {order.status !== "DELIVERED" && order.status !== "CANCELLED" && (
                <WaitTimeArcade
                  contextLabel={\`While \${order.restaurant.name} prepares your order (Est. \${order.estimatedMinutes} min)\`}
                />
              )}`
    );
});

patch("apps/web/src/app/orders/page.tsx", (s) => {
  if (s.includes("WaitTimeArcade")) return s;
  return s
    .replace(
      "  Tabs,\n  TwiggyImage,",
      "  Tabs,\n  TwiggyImage,\n  WaitTimeArcade,"
    )
    .replace(
      "          </aside>",
      `            <WaitTimeArcade contextLabel="Play Chef's Catch or Spice IQ Trivia while waiting for deliveries" />
          </aside>`
    );
});

console.log("\nCinematic Loader, Boot Splash & Interactive Wait-Time Arcade installed!");
