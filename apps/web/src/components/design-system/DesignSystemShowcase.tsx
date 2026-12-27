'use client';

import React from "react";
import {
  CheckCircle2,
  Clock,
  Flame,
  Leaf,
  Palette,
  ShieldCheck,
  Sparkles,
  Star,
  Type,
} from "lucide-react";
import {
  auditDesignSystemContrast,
  buildFoodHeroBackground,
  CUISINE_VISUAL_THEMES,
  formatEtaMinutes,
  formatInr,
  formatRating,
  TWIGGY_BRAND_COLORS,
  TWIGGY_MOTION,
  TWIGGY_RADII,
  TWIGGY_SHADOWS,
  TWIGGY_TYPE_SCALE,
} from "../../design-system";

/**
 * Step 9.1 — Living Twiggy Genie Design System Showcase.
 * Verifies all 8 brand colors, live WCAG 2.1 AA contrast ratios, Geist/Inter type scale,
 * tabular numerals, 12–20px radius tokens, restrained shadows, purposeful motion, and
 * grounded cuisine photography frames.
 */
export function DesignSystemShowcase() {
  const swatches = Object.values(TWIGGY_BRAND_COLORS);
  const contrastAudit = auditDesignSystemContrast();
  const cuisines = Object.values(CUISINE_VISUAL_THEMES).slice(0, 6);

  return (
    <div className="mx-auto max-w-[1320px] space-y-10 px-6 py-10">
      {/* Header */}
      <header className="rounded-twiggy-xl border border-emerald-200 bg-white p-8 shadow-card">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-mint px-3 py-1 text-xs font-semibold text-twiggy-forest">
          <Sparkles className="h-3.5 w-3.5 text-twiggy-fresh" />
          PHASE 09 · STEP 9.1 · LIVING DESIGN SYSTEM
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-twiggy-charcoal">
          Twiggy Genie Design Direction
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
          Warm, appetizing consumer food commerce paired with disciplined AI SaaS clarity — built
          on 8 core brand tokens, Geist / Inter typography with tabular numerals, 12–20px border
          radii, restrained shadows, WCAG 2.1 AA contrast, and reduced-motion-safe transitions.
        </p>
      </header>

      {/* 1. 8 Core Brand Color Tokens */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="h-5 w-5 text-twiggy-forest" />
          <h2 className="text-xl font-bold text-twiggy-charcoal">
            8 Core Brand Colors
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {swatches.map((swatch) => (
            <div
              key={swatch.name}
              className="overflow-hidden rounded-card border border-slate-200 bg-white shadow-card"
            >
              <div
                className="h-20 w-full border-b border-slate-100"
                style={{ backgroundColor: swatch.hex }}
              />
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-twiggy-charcoal">{swatch.name}</span>
                  <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                    {swatch.hex}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-twiggy-forest">{swatch.cssVar}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{swatch.role}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. WCAG 2.1 AA Contrast Matrix */}
      <section className="rounded-twiggy-lg border border-slate-200 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-twiggy-fresh" />
            <h2 className="text-lg font-bold text-twiggy-charcoal">
              Accessible Contrast Verification (WCAG 2.1 AA / AAA)
            </h2>
          </div>
          <span className="rounded-full bg-twiggy-mint px-3 py-1 text-xs font-bold text-twiggy-forest tabular-nums">
            {contrastAudit.filter((p) => p.passesAA).length} / {contrastAudit.length} Pairs Pass AA
          </span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {contrastAudit.map((pair) => (
            <div
              key={pair.id}
              className="rounded-twiggy-md border border-slate-200 p-3.5"
              style={{ backgroundColor: pair.background, color: pair.foreground }}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span>{pair.label}</span>
                <span className="font-mono tabular-nums">{pair.ratio}:1</span>
              </div>
              <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{pair.passesAAA ? "WCAG AAA" : pair.passesAA ? "WCAG AA" : "Review"}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Typography & Tabular Data Numerals */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-twiggy-lg border border-slate-200 bg-white p-6 shadow-card">
          <div className="flex items-center gap-2">
            <Type className="h-5 w-5 text-twiggy-forest" />
            <h2 className="text-lg font-bold text-twiggy-charcoal">
              Geist / Inter Typography Scale
            </h2>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {Object.entries(TWIGGY_TYPE_SCALE).map(([key, tok]) => (
              <div key={key} className="flex items-baseline justify-between gap-4 py-2.5">
                <div>
                  <span className="font-mono text-xs font-bold text-twiggy-forest">{key}</span>
                  <p className="text-xs text-slate-500">{tok.usage}</p>
                </div>
                <span className="font-mono text-xs text-slate-700 tabular-nums">
                  {tok.size} / {tok.lineHeight} · w{tok.weight}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Radii, Shadows & Tabular Data Preview */}
        <div className="space-y-6">
          <div className="rounded-twiggy-lg border border-slate-200 bg-white p-6 shadow-card">
            <h2 className="text-lg font-bold text-twiggy-charcoal">
              Tabular Numerals · Radii (12–20px) · Restrained Shadows
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-3 tabular-nums">
              <div className="rounded-twiggy-sm bg-twiggy-cream p-3 text-center">
                <p className="text-[11px] text-slate-500">Order Total</p>
                <p className="mt-0.5 text-base font-bold text-twiggy-charcoal">
                  {formatInr(2450)}
                </p>
              </div>
              <div className="rounded-twiggy-md bg-twiggy-cream p-3 text-center">
                <p className="text-[11px] text-slate-500">Delivery ETA</p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-base font-bold text-twiggy-forest">
                  <Clock className="h-3.5 w-3.5" />
                  {formatEtaMinutes(24)}
                </p>
              </div>
              <div className="rounded-card bg-twiggy-cream p-3 text-center">
                <p className="text-[11px] text-slate-500">Rating</p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-base font-bold text-twiggy-citrus">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {formatRating(4.6)}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {Object.entries(TWIGGY_RADII).map(([name, val]) => (
                <span
                  key={name}
                  className="border border-slate-200 bg-twiggy-cream px-3 py-1 font-mono text-[11px] text-slate-700"
                  style={{ borderRadius: val }}
                >
                  {name}: {val}
                </span>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
              {(["surface", "card", "elevated"] as const).map((s) => (
                <div
                  key={s}
                  className="rounded-card border border-slate-100 bg-white p-3 font-mono text-slate-700"
                  style={{ boxShadow: TWIGGY_SHADOWS[s] }}
                >
                  shadow-{s}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-twiggy-lg border border-slate-200 bg-white p-5 shadow-card">
            <h3 className="text-sm font-bold text-twiggy-charcoal">
              Purposeful Motion (Reduced-Motion Safe)
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Fast {TWIGGY_MOTION.durations.fast} button states · Smooth{" "}
              {TWIGGY_MOTION.durations.normal} card hover · Standard easing{" "}
              <code className="font-mono text-[11px]">{TWIGGY_MOTION.easings.standard}</code>
            </p>
          </div>
        </div>
      </section>

      {/* 4. Grounded Food Photography Art Direction */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-twiggy-charcoal">
          Cuisine Photography & Grounded Badge Framing
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cuisines.map((c) => (
            <div
              key={c.cuisine}
              className={`overflow-hidden rounded-card border border-slate-200 bg-white shadow-card ${TWIGGY_MOTION.classes.cardHover}`}
            >
              <div
                className="flex h-28 flex-col justify-between p-4 text-white"
                style={{ background: buildFoodHeroBackground(c.cuisine) }}
              >
                <span className="w-fit rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
                  {c.badgeLabel}
                </span>
                <div className="text-base font-bold tracking-tight">{c.cuisine}</div>
              </div>
              <div className="flex items-center justify-between px-4 py-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-medium text-twiggy-forest">
                  <Leaf className="h-3.5 w-3.5" />
                  Dataset-grounded badges
                </span>
                <span className="inline-flex items-center gap-1 text-twiggy-citrus">
                  <Flame className="h-3.5 w-3.5" />
                  Spice 0–5
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
