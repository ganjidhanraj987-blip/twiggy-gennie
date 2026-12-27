/**
 * Phase 09 · Step 9.1 — Twiggy Genie Typography & Tabular Data Formatting
 *
 * Primary font stack: Geist / Inter with clean editorial headings, comfortable body copy,
 * and mandatory tabular numerals for prices (₹), ETAs, ratings, counts, and timers.
 */

export const TWIGGY_FONT_FAMILIES = {
  sans: 'var(--font-inter), "Geist", "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  mono: 'var(--font-mono), "Geist Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
} as const;

export interface TypeScaleToken {
  size: string;
  lineHeight: string;
  letterSpacing: string;
  weight: number;
  usage: string;
}

export const TWIGGY_TYPE_SCALE: Record<string, TypeScaleToken> = {
  display: {
    size: "2.25rem", // 36px
    lineHeight: "1.15",
    letterSpacing: "-0.025em",
    weight: 700,
    usage: "Landing hero headlines",
  },
  h1: {
    size: "1.75rem", // 28px
    lineHeight: "1.2",
    letterSpacing: "-0.02em",
    weight: 700,
    usage: "Page titles & workspace headers",
  },
  h2: {
    size: "1.25rem", // 20px
    lineHeight: "1.3",
    letterSpacing: "-0.015em",
    weight: 700,
    usage: "Section & card titles",
  },
  h3: {
    size: "1rem", // 16px
    lineHeight: "1.4",
    letterSpacing: "-0.01em",
    weight: 600,
    usage: "Restaurant & dish card names",
  },
  body: {
    size: "0.9375rem", // 15px
    lineHeight: "1.55",
    letterSpacing: "0em",
    weight: 400,
    usage: "Chat messages, descriptions & primary reading copy",
  },
  bodySm: {
    size: "0.8125rem", // 13px
    lineHeight: "1.5",
    letterSpacing: "0em",
    weight: 400,
    usage: "Metadata, notices, filter labels & captions",
  },
  data: {
    size: "0.875rem", // 14px
    lineHeight: "1.25",
    letterSpacing: "0em",
    weight: 600,
    usage: "Prices (₹), ETAs, ratings, cart totals & countdowns (tabular-nums)",
  },
  micro: {
    size: "0.6875rem", // 11px
    lineHeight: "1.2",
    letterSpacing: "0.02em",
    weight: 600,
    usage: "Dietary badges, status pills & timestamps",
  },
} as const;

/**
 * Formats an integer INR amount using Indian grouping (e.g. ₹2,000, ₹12,450).
 */
export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString("en-IN")}`;
}

/**
 * Formats deterministic Haversine ETA consistently across cards, chat & checkout.
 */
export function formatEtaMinutes(minutes: number): string {
  const safe = Math.max(1, Math.round(minutes));
  return `${safe} min`;
}

/**
 * Formats restaurant or dish rating to 1 decimal place for tabular alignment.
 */
export function formatRating(rating: number): string {
  const safe = Number.isFinite(rating) ? Math.max(0, Math.min(5, rating)) : 0;
  return safe.toFixed(1);
}

/**
 * Formats restaurant price band (1..4) as Indian rupee tier indicator.
 */
export function formatPriceBand(priceBand: number): string {
  const clamped = Math.max(1, Math.min(4, Math.round(priceBand)));
  return "₹".repeat(clamped);
}
