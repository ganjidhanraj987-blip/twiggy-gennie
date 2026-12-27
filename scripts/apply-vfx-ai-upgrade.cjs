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

// 1. globals.css - Ambient Aurora Mesh, Glassmorphism, 3D Elevation & Spotlight VFX
patch("apps/web/src/app/globals.css", (s) => {
  if (s.includes(".twiggy-aurora-bg")) return s;
  return (
    s.trimEnd() +
    `

/* ============================================================================
   Twiggy Genie Next-Gen Elevation, Glassmorphism & Ambient VFX Layer
   ============================================================================ */
.twiggy-aurora-bg {
  background-image:
    radial-gradient(640px circle at 12% 8%, rgba(22, 163, 74, 0.14), transparent 55%),
    radial-gradient(560px circle at 88% 14%, rgba(234, 88, 12, 0.14), transparent 52%),
    radial-gradient(700px circle at 50% 100%, rgba(20, 83, 45, 0.08), transparent 60%);
}

.twiggy-aurora-dark {
  background-color: #0b1120;
  background-image:
    radial-gradient(520px circle at 15% 15%, rgba(34, 197, 94, 0.22), transparent 55%),
    radial-gradient(560px circle at 85% 20%, rgba(234, 88, 12, 0.24), transparent 55%),
    radial-gradient(480px circle at 50% 95%, rgba(56, 189, 248, 0.14), transparent 55%);
}

.twiggy-glass {
  background: rgba(255, 255, 255, 0.78);
  backdrop-filter: blur(14px) saturate(160%);
  -webkit-backdrop-filter: blur(14px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.65);
  box-shadow:
    0 12px 32px -12px rgba(15, 23, 42, 0.12),
    0 2px 6px -1px rgba(15, 23, 42, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.85);
}

.twiggy-glass-dark {
  background: rgba(15, 23, 42, 0.86);
  backdrop-filter: blur(18px) saturate(180%);
  -webkit-backdrop-filter: blur(18px) saturate(180%);
  border: 1px solid rgba(148, 163, 184, 0.24);
  box-shadow:
    0 24px 54px -18px rgba(2, 6, 23, 0.65),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.twiggy-spotlight-card {
  position: relative;
  --mx: 50%;
  --my: 50%;
}

.twiggy-spotlight-card::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  opacity: 0;
  transition: opacity 220ms ease;
  background: radial-gradient(
    340px circle at var(--mx) var(--my),
    rgba(234, 88, 12, 0.11),
    rgba(22, 163, 74, 0.06) 42%,
    transparent 72%
  );
  z-index: 1;
}

.twiggy-spotlight-card:hover::before {
  opacity: 1;
}

.twiggy-elevation-3d {
  box-shadow:
    0 4px 12px -2px rgba(15, 23, 42, 0.07),
    0 12px 28px -8px rgba(15, 23, 42, 0.10),
    0 1px 0 rgba(255, 255, 255, 0.8) inset;
  transition: transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1),
    box-shadow 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.twiggy-elevation-3d:hover {
  box-shadow:
    0 18px 40px -12px rgba(15, 23, 42, 0.18),
    0 6px 16px -4px rgba(234, 88, 12, 0.12);
}

@keyframes twiggy-orb-float {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-5px); }
}

@keyframes twiggy-beam-flow {
  0% { background-position: 0% 50%; }
  100% { background-position: 200% 50%; }
}

.animate-twiggy-orb {
  animation: twiggy-orb-float 3.4s ease-in-out infinite;
}

.twiggy-neural-beam {
  background: linear-gradient(90deg, #16a34a, #ea580c, #38bdf8, #16a34a);
  background-size: 200% 100%;
  animation: twiggy-beam-flow 2.4s linear infinite;
}
`
  );
});

// 2. Upgrade TwiggyMotion.tsx - Cursor-Tracking 3D Spotlight MotionCard, ScrollProgressBar & PageTransitionShell
writeFile(
  "apps/web/src/components/motion/TwiggyMotion.tsx",
  `'use client';

import React, { useCallback } from "react";
import {
  MotionConfig,
  motion,
  useScroll,
  useSpring,
  type HTMLMotionProps,
} from "framer-motion";
import { TWIGGY_MOTION } from "../../design-system/motion";
import { cn } from "../../lib/utils";

export function TwiggyMotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: "0% 50%" }}
      className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-[3px] twiggy-neural-beam"
    />
  );
}

export function PageTransitionShell({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function MotionSection({
  children,
  className,
  ...rest
}: HTMLMotionProps<"section">) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.32, ease: TWIGGY_MOTION.framer.easeStandard }}
      className={className}
      {...rest}
    >
      {children}
    </motion.section>
  );
}

export function MotionCard({
  children,
  className,
  disableHoverLift = false,
  onMouseMove,
  ...rest
}: HTMLMotionProps<"div"> & { disableHoverLift?: boolean }) {
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!disableHoverLift) {
        const rect = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", \`\${e.clientX - rect.left}px\`);
        e.currentTarget.style.setProperty("--my", \`\${e.clientY - rect.top}px\`);
      }
      onMouseMove?.(e);
    },
    [disableHoverLift, onMouseMove],
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={disableHoverLift ? undefined : { y: -4, scale: 1.006 }}
      whileTap={disableHoverLift ? undefined : { scale: 0.994 }}
      transition={{ type: "spring", stiffness: 360, damping: 26 }}
      onMouseMove={handleMouseMove}
      className={cn(
        !disableHoverLift && "twiggy-spotlight-card twiggy-elevation-3d",
        className,
      )}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function MotionStaggerList({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={TWIGGY_MOTION.framer.staggerContainer}
      initial="hidden"
      animate="show"
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function MotionStaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div variants={TWIGGY_MOTION.framer.staggerItem} className={className}>
      {children}
    </motion.div>
  );
}
`
);

// 3. Create apps/web/src/app/template.tsx for automatic route transitions
writeFile(
  "apps/web/src/app/template.tsx",
  `import React from "react";
import { PageTransitionShell } from "../components/motion/TwiggyMotion";

export default function RootTemplate({ children }: { children: React.ReactNode }) {
  return <PageTransitionShell>{children}</PageTransitionShell>;
}
`
);

// 4. Create NeuralThinkingBeam.tsx - Live 5-Node Agentic Pipeline Visualizer in /genie
writeFile(
  "apps/web/src/components/ai/NeuralThinkingBeam.tsx",
  `'use client';

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Brain, Cpu, ShieldCheck, Sparkles, UtensilsCrossed } from "lucide-react";

const PIPELINE_NODES = [
  { id: "intent", label: "Intent NLP", icon: Brain },
  { id: "policy", label: "Policy Shield", icon: ShieldCheck },
  { id: "catalog", label: "3,000-Dish Graph", icon: UtensilsCrossed },
  { id: "ranker", label: "Budget & ETA Ranker", icon: Cpu },
  { id: "reply", label: "Grounded Proposal", icon: Sparkles },
] as const;

export function NeuralThinkingBeam({ active }: { active: boolean }) {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (!active) {
      setActiveIdx(0);
      return;
    }
    const id = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % PIPELINE_NODES.length);
    }, 520);
    return () => clearInterval(id);
  }, [active]);

  if (!active) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6 }}
      className="overflow-hidden rounded-twiggy-lg border border-emerald-500/30 bg-slate-950 p-4 text-white shadow-elevated"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
          GENIE NEURAL PIPELINE EXECUTING
        </div>
        <span className="font-mono text-[10px] text-slate-400">
          PolicyEngine + MCP Live
        </span>
      </div>

      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-slate-800">
        <div className="h-full w-full twiggy-neural-beam" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {PIPELINE_NODES.map((node, idx) => {
          const Icon = node.icon;
          const isCurrent = idx === activeIdx;
          const isDone = idx < activeIdx;
          return (
            <div
              key={node.id}
              className={
                isCurrent
                  ? "flex items-center gap-1.5 rounded-twiggy-sm border border-orange-400/60 bg-orange-500/15 px-2.5 py-2 text-[11px] font-bold text-orange-200 shadow-sm"
                  : isDone
                    ? "flex items-center gap-1.5 rounded-twiggy-sm border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-2 text-[11px] font-semibold text-emerald-200"
                    : "flex items-center gap-1.5 rounded-twiggy-sm border border-slate-800 bg-slate-900/70 px-2.5 py-2 text-[11px] font-medium text-slate-400"
              }
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{node.label}</span>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
`
);

// 5. Create AiCommandPalette.tsx - Global Ctrl+K Spotlight AI Command Bar
writeFile(
  "apps/web/src/components/ai/AiCommandPalette.tsx",
  `'use client';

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
  { label: "Open Genie AI Workspace", href: "/genie", desc: "Multimodal chat, voice, Hinglish & live cart", icon: Bot },
  { label: "Browse All 3,000 Dishes", href: "/dishes", desc: "Real food photos, filters & instant add", icon: UtensilsCrossed },
  { label: "Explore 120 Kitchens", href: "/restaurants", desc: "6 Indian cities with deterministic ETA", icon: Compass },
  { label: "Start Group Ordering Room", href: "/group", desc: "Share invite link & split cart bills", icon: Users },
  { label: "MCP Inspector Playground", href: "/developer", desc: "Live 8-tool Streamable HTTP workbench", icon: Code2 },
  { label: "Admin Operations Console", href: "/admin", desc: "KPIs, kitchen toggles & live simulator", icon: LayoutDashboard },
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
        .then((res) => setResults(res.dishes))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [open, query]);

  const launchGenie = (promptText: string) => {
    setOpen(false);
    setQuery("");
    router.push(\`/genie?prompt=\${encodeURIComponent(promptText)}\`);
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
                              \`Order \${dish.name} from \${dish.restaurant.name} in \${dish.restaurant.city}\`,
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
                        Press Enter to let Genie AI understand and search for &ldquo;{query.trim()}&rdquo;.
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
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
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
`
);

// 6. Create FloatingGenieOrb.tsx - Persistent Ambient AI Copilot Orb + Browser Voice
writeFile(
  "apps/web/src/components/ai/FloatingGenieOrb.tsx",
  `'use client';

import React, { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Bot, Mic, MicOff, ShieldCheck, Sparkles, X } from "lucide-react";
import { detectBrowserSpeechCapabilities, startVoiceRecognition } from "../voice";

const QUICK_MOODS = [
  { label: "Rainy Comfort", prompt: "Hot comforting spicy meal under Rs 300 in 30 mins" },
  { label: "High-Protein Focus", prompt: "Healthy high protein bowl or salad under Rs 350" },
  { label: "Pure Jain Sattvic", prompt: "Certified Jain friendly meal without onion or garlic" },
  { label: "Street Cravings", prompt: "Evening street food chaat or pav bhaji under Rs 200" },
] as const;

export function FloatingGenieOrb() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);

  if (pathname?.startsWith("/genie")) {
    return null;
  }

  const sendToGenie = (promptText: string) => {
    const clean = promptText.trim();
    if (!clean) return;
    setOpen(false);
    setInput("");
    router.push(\`/genie?prompt=\${encodeURIComponent(clean)}\`);
  };

  const handleVoiceCapture = () => {
    if (listening) return;
    const caps = detectBrowserSpeechCapabilities();
    if (!caps.sttSupported) return;
    setListening(true);
    startVoiceRecognition("en-IN", {
      onInterim: (t) => setInput(t),
      onFinal: ({ transcript }) => {
        setListening(false);
        setInput(transcript);
      },
      onError: () => setListening(false),
      onEnd: () => setListening(false),
    });
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="w-[330px] overflow-hidden rounded-twiggy-xl twiggy-glass-dark text-white sm:w-[360px]"
          >
            <div className="flex items-center justify-between border-b border-slate-700/80 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-orange-500 text-white shadow-md">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-white">Genie Ambient Copilot</p>
                  <p className="text-[10px] text-emerald-300">Voice | Hinglish | Policy Guarded</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Genie quick copilot"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 p-4">
              <p className="text-xs leading-relaxed text-slate-300">
                Tell me your craving, mood, budget, or dietary needs - I will open Genie with live
                verified dishes ready to review.
              </p>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_MOODS.map((m) => (
                  <button
                    key={m.label}
                    type="button"
                    onClick={() => sendToGenie(m.prompt)}
                    className="rounded-full border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-orange-400/60 hover:bg-orange-500/20 hover:text-orange-200"
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendToGenie(input);
                }}
                className="flex items-center gap-1.5 rounded-twiggy-md border border-slate-700 bg-slate-900/90 p-1.5"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={listening ? "Listening..." : "Ask Genie or tap mic..."}
                  className="w-full bg-transparent px-2 text-xs text-white placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleVoiceCapture}
                  aria-label="Voice input for Genie"
                  className={
                    listening
                      ? "rounded-lg bg-rose-600 p-2 text-white animate-pulse"
                      : "rounded-lg bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white"
                  }
                >
                  {listening ? (
                    <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="submit"
                  aria-label="Send to Genie"
                  className="rounded-lg bg-twiggy-orange p-2 text-white transition hover:bg-twiggy-orange-hover"
                >
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </form>

              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Never places order without confirmation
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    window.dispatchEvent(new Event("twiggy:open-command-palette"));
                  }}
                  className="font-mono text-orange-300 hover:underline"
                >
                  Ctrl+K
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        whileHover={{ scale: 1.07 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Toggle Twiggy Genie Ambient AI Copilot"
        className="group relative flex h-14 items-center gap-2.5 rounded-full border border-emerald-400/40 bg-slate-950 pl-3.5 pr-4 text-white shadow-popover animate-twiggy-orb"
      >
        <span className="absolute -inset-0.5 -z-10 rounded-full opacity-55 blur-md twiggy-neural-beam transition group-hover:opacity-90" />
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-orange-500">
          <Sparkles className="h-4 w-4 text-white" aria-hidden="true" />
        </span>
        <span className="text-xs font-extrabold tracking-tight">Ask Genie</span>
      </motion.button>
    </div>
  );
}
`
);

// 7. Create FutureAiShowcase.tsx - Sensory Mood-to-Meal AI Studio on Home Page
writeFile(
  "apps/web/src/components/ai/FutureAiShowcase.tsx",
  `'use client';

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
    description: "Verified jainFriendly=true dishes enforced strictly in backend PolicyEngine code.",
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
  { icon: Brain, title: "Autonomous Multi-Turn Memory", detail: "Edits quantities, swaps dishes & remembers usuals safely" },
  { icon: ShieldCheck, title: "Deterministic Safety Shield", detail: "Veg != Jain, fail-closed allergens & >Rs 2,000 re-confirm" },
  { icon: Terminal, title: "Agent-to-Agent MCP Protocol", detail: "8 typed Streamable HTTP tools ready for Claude & Cursor" },
  { icon: Radio, title: "Real-Time SSE Telemetry", detail: "Live order stage push notifications across every screen" },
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
                  ? \`flex flex-col justify-between rounded-card border bg-gradient-to-br \${mood.accent} p-4 text-left shadow-elevated\`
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
            router.push(\`/genie?prompt=\${encodeURIComponent(\`\${activeMood.prompt} in \${city}\`)}\`)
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
`
);

// 8. Export new AI components in apps/web/src/components/ai/index.ts
patch("apps/web/src/components/ai/index.ts", (s) => {
  let out = s.trimEnd();
  for (const line of [
    'export * from "./AiCommandPalette";',
    'export * from "./FloatingGenieOrb";',
    'export * from "./FutureAiShowcase";',
    'export * from "./NeuralThinkingBeam";',
  ]) {
    if (!out.includes(line)) out += "\n" + line;
  }
  return out + "\n";
});

// 9. Mount ScrollProgressBar, AiCommandPalette & FloatingGenieOrb globally in layout.tsx
patch("apps/web/src/app/layout.tsx", (s) => {
  if (s.includes("AiCommandPalette")) return s;
  return s
    .replace(
      'import { TwiggyMotionProvider } from "../components/motion/TwiggyMotion";',
      'import { ScrollProgressBar, TwiggyMotionProvider } from "../components/motion/TwiggyMotion";\nimport { AiCommandPalette } from "../components/ai/AiCommandPalette";\nimport { FloatingGenieOrb } from "../components/ai/FloatingGenieOrb";'
    )
    .replace(
      'className="min-h-screen bg-twiggy-cream font-sans text-twiggy-charcoal antialiased"',
      'className="min-h-screen bg-twiggy-cream twiggy-aurora-bg font-sans text-twiggy-charcoal antialiased"'
    )
    .replace(
      '<div id="main-content">{children}</div>',
      '<ScrollProgressBar />\n              <div id="main-content">{children}</div>\n              <AiCommandPalette />\n              <FloatingGenieOrb />'
    );
});

// 10. Upgrade Header.tsx - Glassmorphism, Spring Shared-Element Active Nav Pill & Ctrl+K Trigger
patch("apps/web/src/components/layout/Header.tsx", (s) => {
  if (s.includes("twiggy-active-nav-pill")) return s;
  return s
    .replace(
      'import { Menu, ShoppingBag, Sparkles, User } from "lucide-react";',
      'import { motion } from "framer-motion";\nimport { Menu, Search, ShoppingBag, Sparkles, User } from "lucide-react";'
    )
    .replace(
      '"sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md",',
      '"sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 shadow-surface backdrop-blur-xl",'
    )
    .replace(
      `            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "rounded-twiggy-sm px-3.5 py-2 text-xs font-semibold transition-colors",
                  isActive
                    ? "bg-twiggy-mint text-twiggy-forest"
                    : "text-slate-600 hover:bg-twiggy-cream hover:text-twiggy-charcoal",
                )}
              >
                {item.label}
              </Link>
            );`,
      `            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative rounded-twiggy-sm px-3.5 py-2 text-xs font-semibold transition-colors",
                  isActive
                    ? "text-twiggy-forest"
                    : "text-slate-600 hover:text-twiggy-charcoal",
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="twiggy-active-nav-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 -z-10 rounded-twiggy-sm border border-emerald-200 bg-twiggy-mint shadow-sm"
                  />
                )}
                {item.label}
              </Link>
            );`
    )
    .replace(
      "          {rightSlot}\n          <NotificationBell />",
      `          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("twiggy:open-command-palette"))}
            aria-label="Open AI Command Palette"
            className="hidden items-center gap-2 rounded-twiggy-sm border border-slate-200 bg-twiggy-cream/90 px-2.5 py-1.5 text-xs font-semibold text-slate-600 shadow-surface transition hover:border-twiggy-orange/45 hover:bg-white hover:text-twiggy-charcoal md:inline-flex"
          >
            <Search className="h-3.5 w-3.5 text-twiggy-orange" aria-hidden="true" />
            <span>Ask AI</span>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
              Ctrl+K
            </kbd>
          </button>
          {rightSlot}
          <NotificationBell />`
    );
});

// 11. Mount FutureAiShowcase on Home Page (apps/web/src/app/page.tsx)
patch("apps/web/src/app/page.tsx", (s) => {
  if (s.includes("FutureAiShowcase")) return s;
  return s
    .replace(
      'import { AppShell, ContextualCravingsBar, MotionCard, MotionSection, TwiggyImage } from "../components";',
      'import { AppShell, ContextualCravingsBar, FutureAiShowcase, MotionCard, MotionSection, TwiggyImage } from "../components";'
    )
    .replace(
      "<ContextualCravingsBar city={selectedCity} />",
      "<FutureAiShowcase city={selectedCity} />\n\n        <ContextualCravingsBar city={selectedCity} />"
    );
});

// 12. Upgrade GenieWorkspace.tsx - NeuralThinkingBeam VFX + ?prompt= Auto-Handoff
patch("apps/web/src/components/genie/GenieWorkspace.tsx", (s) => {
  let out = s;
  if (!out.includes("NeuralThinkingBeam")) {
    out = out.replace(
      'import { MultiTurnContextBar } from "../ai/MultiTurnContextBar";',
      'import { MultiTurnContextBar } from "../ai/MultiTurnContextBar";\nimport { NeuralThinkingBeam } from "../ai/NeuralThinkingBeam";'
    );
  }
  if (!out.includes("<NeuralThinkingBeam active={sending} />")) {
    out = out.replace(
      "            <div ref={endRef} />",
      "            <NeuralThinkingBeam active={sending} />\n            <div ref={endRef} />"
    );
  }
  if (!out.includes("urlPromptConsumedRef")) {
    out = out.replace(
      "  const abortRef = useRef<AbortController | null>(null);",
      "  const abortRef = useRef<AbortController | null>(null);\n  const urlPromptConsumedRef = useRef(false);"
    );
    out = out.replace(
      "  const handleNewConversation = async () => {",
      `  useEffect(() => {
    if (urlPromptConsumedRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const initialPrompt = params.get("prompt")?.trim();
    if (!initialPrompt) return;
    urlPromptConsumedRef.current = true;
    const cleanUrl = window.location.pathname;
    window.history.replaceState({}, "", cleanUrl);
    const t = setTimeout(() => {
      void handleSendMessage(initialPrompt);
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNewConversation = async () => {`
    );
  }
  return out;
});

console.log("\nNext-Gen UI, Page Transitions, VFX & Future-AI upgrades applied!");
