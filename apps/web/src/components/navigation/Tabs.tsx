'use client';

import React from "react";
import { cn } from "../../lib/utils";

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
  tabs: readonly TabOption<T>[];
  activeId: T;
  onChange: (id: T) => void;
  variant?: "pill" | "underline";
  ariaLabel?: string;
  className?: string;
}

export function Tabs<T extends string = string>({
  tabs,
  activeId,
  onChange,
  variant = "pill",
  ariaLabel = "Section tabs",
  className,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        variant === "pill"
          ? "inline-flex flex-wrap gap-1.5 rounded-twiggy-md bg-twiggy-cream p-1"
          : "flex flex-wrap gap-4 border-b border-slate-200",
        className,
      )}
    >
      {tabs.map((tab, idx) => {
        const selected = tab.id === activeId;
        return (
          <button
            key={`${String(tab.id ?? idx)}-${idx}`}
            type="button"
            role="tab"
            aria-selected={selected}
            disabled={tab.disabled}
            onClick={() => onChange(tab.id)}
            className={cn(
              "inline-flex items-center gap-1.5 text-xs font-semibold transition-colors disabled:opacity-45",
              variant === "pill"
                ? cn(
                    "rounded-twiggy-sm px-3.5 py-2",
                    selected
                      ? "bg-twiggy-forest text-white shadow-surface"
                      : "text-slate-600 hover:bg-white hover:text-twiggy-charcoal",
                  )
                : cn(
                    "-mb-px border-b-2 pb-2.5 pt-1",
                    selected
                      ? "border-twiggy-forest text-twiggy-forest"
                      : "border-transparent text-slate-500 hover:text-twiggy-charcoal",
                  ),
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums",
                  selected && variant === "pill"
                    ? "bg-white/20 text-white"
                    : "bg-twiggy-mint text-twiggy-forest",
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
