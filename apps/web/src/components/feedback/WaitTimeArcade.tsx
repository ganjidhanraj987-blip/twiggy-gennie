"use client";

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
    detail:
      "Karnataka Byadgi chillies add deep crimson color and rich warmth without harsh bitterness.",
  },
  {
    q: "What makes Pav Bhaji butter melt so richly on a street tawa?",
    options: ["Cold water splash", "High-heat iron tawa mashing", "Freezing the bhaji"],
    answerIdx: 1,
    detail:
      "Continuous mashing on a seasoned flat iron tawa emulsifies spiced vegetables with butter.",
  },
  {
    q: "How does Twiggy Genie compute delivery ETA deterministically?",
    options: [
      "Random guess",
      "Max parallel prep time + Haversine travel time",
      "Sum of all dish prep times",
    ],
    answerIdx: 1,
    detail:
      "Kitchen stations cook dishes in parallel, so ETA uses max(prepMinutes) plus distance travel.",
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
    detail:
      "Every confirmationId expires in 300 seconds and invalidates immediately if cart contents change.",
  },
  {
    q: "Which cooking vessel inspired the name Kadai Paneer?",
    options: ["Heavy deep Indian wok (kadhai)", "Clay tandoor oven", "Bamboo steamer"],
    answerIdx: 0,
    detail:
      "Freshly pounded coriander and dried chillies are tossed over high flame inside a heavy kadhai.",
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
  const [feedback, setFeedback] = useState<string>(
    "Tap safe dishes & bonuses. Dodge red policy traps!",
  );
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
      setFeedback(`Blocked ${token.label}! Watch out for policy traps (${token.points} pts).`);
    } else {
      const nextCombo = combo + 1;
      const bonus = nextCombo >= 3 ? 5 : 0;
      const gained = token.points + bonus;
      setCombo(nextCombo);
      setScore((s) => s + gained);
      setFeedback(
        bonus > 0
          ? `+${gained} pts! ${nextCombo}x Combo on ${token.label}!`
          : `+${gained} pts! Caught ${token.label}.`,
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
                  {timeLeft === 0
                    ? `Final Score: ${score} pts!`
                    : "Chef's Policy Catch (30s Sprint)"}
                </p>
                <p className="mt-1 max-w-xs text-[11px] text-slate-300">
                  Tap green safe dishes &amp; gold Jain bonuses for combos. Never tap red allergen
                  or prompt-injection traps!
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
                  style={{ left: `${tok.xPct}%`, top: `${tok.yPct}%` }}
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
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleTriviaPick(idx)}
                  className={cls}
                >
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
