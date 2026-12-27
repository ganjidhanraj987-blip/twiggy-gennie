"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ShieldCheck, Sparkles, UtensilsCrossed } from "lucide-react";
import { resolveDishImage } from "../../design-system";
import { TwiggyImage } from "../media/TwiggyImage";

const ORBIT_DISHES = [
  {
    name: "Hyderabadi Chicken Biryani",
    cuisine: "Biryani",
    pos: "-top-5 left-1/2 -translate-x-1/2",
  },
  { name: "Mysore Masala Dosa", cuisine: "South Indian", pos: "top-1/2 -right-5 -translate-y-1/2" },
  {
    name: "Paneer Butter Masala",
    cuisine: "North Indian",
    pos: "-bottom-5 left-1/2 -translate-x-1/2",
  },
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
                  className={`absolute ${d.pos} h-14 w-14 overflow-hidden rounded-full border-2 border-white/30 shadow-elevated`}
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
                animate={{ width: `${pct}%` }}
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
