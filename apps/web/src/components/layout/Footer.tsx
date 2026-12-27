'use client';

import React from "react";
import Link from "next/link";
import { ShieldCheck, Sparkles } from "lucide-react";
import { cn } from "../../lib/utils";

export function Footer({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        "border-t border-slate-200 bg-white text-xs text-slate-600",
        className,
      )}
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-twiggy-forest text-white">
            <Sparkles className="h-3.5 w-3.5 text-twiggy-mint" />
          </span>
          <div>
            <p className="font-bold text-twiggy-charcoal">Twiggy Genie</p>
            <p className="text-[11px] text-slate-500">
              AI-Native Food Commerce · Web + Remote MCP Streamable HTTP
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 font-medium">
          <Link href="/restaurants" className="hover:text-twiggy-forest">
            Restaurants
          </Link>
          <Link href="/genie" className="hover:text-twiggy-forest">
            Genie Workspace
          </Link>
          <Link href="/developer" className="hover:text-twiggy-forest">
            MCP Developer Centre
          </Link>
          <Link href="/design-system" className="hover:text-twiggy-forest">
            Design System
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full bg-twiggy-mint px-2.5 py-0.5 text-[11px] font-semibold text-twiggy-forest">
            <ShieldCheck className="h-3.5 w-3.5 text-twiggy-fresh" />
            Backend Policy Enforced
          </span>
        </div>
      </div>
    </footer>
  );
}
