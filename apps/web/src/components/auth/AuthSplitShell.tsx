"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, Sparkles, UtensilsCrossed } from "lucide-react";

interface AuthSplitShellProps {
  title: string;
  subtitle: string;
  badge: string;
  children: React.ReactNode;
}

export function AuthSplitShell({ title, subtitle, badge, children }: AuthSplitShellProps) {
  return (
    <div className="grid min-h-screen bg-twiggy-cream lg:grid-cols-12">
      {/* Left Brand & Trust Showcase */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-twiggy-charcoal p-10 text-white lg:col-span-5 lg:flex xl:p-14">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-twiggy-forest/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-twiggy-fresh/25 blur-3xl" />

        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-twiggy-forest text-lg font-bold text-white shadow-sm">
              T
            </span>
            <div>
              <p className="text-base font-bold tracking-tight text-white">Twiggy Genie</p>
              <p className="text-[11px] font-medium uppercase tracking-widest text-twiggy-mint">
                Intelligent Food Commerce
              </p>
            </div>
          </Link>

          <div className="mt-14 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-twiggy-mint">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Native Ordering + Remote MCP
            </span>
            <h2 className="text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
              Your food. Your preferences. Your AI.
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-slate-300">
              Order naturally across 120 curated restaurants and 3,000 dishes in 6 Indian cities —
              backed by server-enforced dietary, allergen, and checkout confirmation guardrails.
            </p>
          </div>
        </div>

        <div className="relative z-10 space-y-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-twiggy-fresh" />
              <div>
                <p className="text-sm font-semibold text-white">Code-Enforced Trust Engine</p>
                <p className="mt-0.5 text-xs text-slate-300">
                  Veg, Jain, Eggetarian, and 7 allergen safeguards verified in PostgreSQL before any
                  dish enters your cart.
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
            <div className="flex items-start gap-3">
              <UtensilsCrossed className="mt-0.5 h-5 w-5 shrink-0 text-twiggy-citrus" />
              <div>
                <p className="text-sm font-semibold text-white">Consistent Everywhere</p>
                <p className="mt-0.5 text-xs text-slate-300">
                  Isolated HTTP-only cookie sessions for Genie Web and dedicated Bearer tokens for
                  external MCP assistants.
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Form Panel */}
      <main className="flex flex-col justify-center px-6 py-12 sm:px-10 lg:col-span-7 xl:px-20">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-twiggy-forest font-bold text-white">
                T
              </span>
              <span className="text-base font-bold text-twiggy-charcoal">Twiggy Genie</span>
            </Link>
          </div>

          <div className="rounded-card border border-slate-200/80 bg-white p-8 shadow-sm">
            <span className="inline-flex items-center rounded-full bg-twiggy-mint px-3 py-1 text-xs font-semibold text-twiggy-forest">
              {badge}
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-twiggy-charcoal">{title}</h1>
            <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}
