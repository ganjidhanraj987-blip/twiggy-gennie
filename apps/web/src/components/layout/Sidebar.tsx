'use client';

import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { cn } from "../../lib/utils";

export interface SidebarItem {
  id: string;
  label: string;
  href?: string;
  icon?: React.ReactNode;
  badge?: string | number;
  active?: boolean;
  onClick?: () => void;
}

export interface SidebarSection {
  title?: string;
  items: readonly SidebarItem[];
}

export interface SidebarProps {
  sections: readonly SidebarSection[];
  headerSlot?: React.ReactNode;
  footerSlot?: React.ReactNode;
  safetySummary?: string;
  className?: string;
}

export function Sidebar({
  sections,
  headerSlot,
  footerSlot,
  safetySummary,
  className,
}: SidebarProps) {
  return (
    <aside
      aria-label="Sidebar navigation"
      className={cn(
        "flex h-full w-64 shrink-0 flex-col border-r border-slate-200 bg-white",
        className,
      )}
    >
      {headerSlot && <div className="border-b border-slate-100 p-4">{headerSlot}</div>}

      <div className="flex-1 space-y-5 overflow-y-auto p-3.5">
        {sections.map((section, sIdx) => (
          <div key={section.title ?? `sec-${sIdx}`}>
            {section.title && (
              <p className="mb-1.5 px-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {section.title}
              </p>
            )}
            <ul className="space-y-1">
              {section.items.map((item) => {
                const baseCls = cn(
                  "flex w-full items-center justify-between gap-2 rounded-twiggy-sm px-2.5 py-2 text-left text-xs font-semibold transition-colors",
                  item.active
                    ? "bg-twiggy-mint text-twiggy-forest"
                    : "text-slate-700 hover:bg-twiggy-cream hover:text-twiggy-charcoal",
                );

                const inner = (
                  <>
                    <span className="flex min-w-0 items-center gap-2">
                      {item.icon && <span className="shrink-0 text-twiggy-fresh">{item.icon}</span>}
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-twiggy-forest shadow-surface tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </>
                );

                return (
                  <li key={item.id}>
                    {item.href ? (
                      <Link
                        href={item.href}
                        aria-current={item.active ? "page" : undefined}
                        className={baseCls}
                      >
                        {inner}
                      </Link>
                    ) : (
                      <button type="button" onClick={item.onClick} className={baseCls}>
                        {inner}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {safetySummary && (
        <div className="mx-3.5 mb-3 rounded-twiggy-md border border-emerald-200 bg-twiggy-cream p-3 text-[11px] text-twiggy-forest">
          <div className="flex items-center gap-1.5 font-bold">
            <ShieldCheck className="h-3.5 w-3.5 text-twiggy-fresh" />
            Policy Guardrails Active
          </div>
          <p className="mt-1 text-slate-600">{safetySummary}</p>
        </div>
      )}

      {footerSlot && <div className="border-t border-slate-100 p-3.5">{footerSlot}</div>}
    </aside>
  );
}
