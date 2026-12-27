'use client';

import React from "react";
import { Languages } from "lucide-react";
import type { DetectedLanguage } from "@twiggy/contracts";
import { cn } from "../../lib/utils";

const LANG_META: Record<DetectedLanguage, { label: string; cls: string }> = {
  en: { label: "English", cls: "border-slate-200 bg-twiggy-cream text-slate-700" },
  hinglish: { label: "Hinglish", cls: "border-emerald-200 bg-twiggy-mint text-twiggy-forest" },
  hi: { label: "हिन्दी (Hindi)", cls: "border-amber-200 bg-twiggy-citrus-surface text-amber-900" },
};

/**
 * Step 10.3 — Displays active English / Hinglish / Hindi (Devanagari) language support
 * badge inside the Genie Workspace header & extracted constraint chips.
 */
export function LanguageModeBadge({
  language = "hinglish",
  compact = false,
  className,
}: {
  language?: DetectedLanguage;
  compact?: boolean;
  className?: string;
}) {
  const m = LANG_META[language];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
        m.cls,
        className,
      )}
    >
      <Languages className="h-3 w-3 shrink-0" />
      <span>{compact ? m.label : `EN · Hinglish · हिन्दी (${m.label})`}</span>
    </span>
  );
}
