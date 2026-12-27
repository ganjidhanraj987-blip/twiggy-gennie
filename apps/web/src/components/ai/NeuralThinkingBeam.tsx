'use client';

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
