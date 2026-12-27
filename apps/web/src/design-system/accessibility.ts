import { TWIGGY_BRAND_COLORS, TWIGGY_SEMANTIC_TOKENS } from "./tokens";

export interface ContrastAuditPair {
  id: string;
  label: string;
  foreground: string;
  background: string;
  minRatioRequired: number;
  ratio: number;
  passesAA: boolean;
  passesAAA: boolean;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * WCAG 2.1 relative luminance calculation.
 */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/**
 * Computes exact WCAG 2.1 contrast ratio (1.0 .. 21.0) between two hex colors.
 */
export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

/**
 * Audits all core Twiggy Genie foreground/background combinations against WCAG 2.1 AA (>= 4.5:1 for normal text).
 */
export function auditDesignSystemContrast(): ContrastAuditPair[] {
  const specs: Array<{
    id: string;
    label: string;
    foreground: string;
    background: string;
    minRatioRequired: number;
  }> = [
    {
      id: "charcoal_on_cream",
      label: "Primary text (Charcoal) on Cream canvas",
      foreground: TWIGGY_BRAND_COLORS.charcoal.hex,
      background: TWIGGY_BRAND_COLORS.cream.hex,
      minRatioRequired: 4.5,
    },
    {
      id: "charcoal_on_white",
      label: "Primary text (Charcoal) on White card",
      foreground: TWIGGY_BRAND_COLORS.charcoal.hex,
      background: TWIGGY_BRAND_COLORS.white.hex,
      minRatioRequired: 4.5,
    },
    {
      id: "muted_on_white",
      label: "Muted metadata text on White card",
      foreground: TWIGGY_SEMANTIC_TOKENS.text.muted,
      background: TWIGGY_BRAND_COLORS.white.hex,
      minRatioRequired: 4.5,
    },
    {
      id: "white_on_forest",
      label: "White button label on Forest primary CTA",
      foreground: TWIGGY_BRAND_COLORS.white.hex,
      background: TWIGGY_BRAND_COLORS.forest.hex,
      minRatioRequired: 4.5,
    },
    {
      id: "forest_on_mint",
      label: "Forest badge text on Mint pill",
      foreground: TWIGGY_BRAND_COLORS.forest.hex,
      background: TWIGGY_BRAND_COLORS.mint.hex,
      minRatioRequired: 4.5,
    },
    {
      id: "forest_on_cream",
      label: "Forest link/accent on Cream surface",
      foreground: TWIGGY_BRAND_COLORS.forest.hex,
      background: TWIGGY_BRAND_COLORS.cream.hex,
      minRatioRequired: 4.5,
    },
    {
      id: "fresh_on_white",
      label: "Fresh positive text on White surface",
      foreground: TWIGGY_BRAND_COLORS.fresh.hex,
      background: TWIGGY_BRAND_COLORS.white.hex,
      minRatioRequired: 4.5,
    },
    {
      id: "warning_on_citrus_surface",
      label: "Amber warning text on Citrus surface",
      foreground: TWIGGY_SEMANTIC_TOKENS.text.warning,
      background: TWIGGY_BRAND_COLORS.citrus.surfaceHex,
      minRatioRequired: 4.5,
    },
    {
      id: "danger_on_coral_surface",
      label: "Crimson alert text on Coral surface",
      foreground: TWIGGY_SEMANTIC_TOKENS.text.danger,
      background: TWIGGY_BRAND_COLORS.coral.surfaceHex,
      minRatioRequired: 4.5,
    },
  ];

  return specs.map((s) => {
    const ratio = contrastRatio(s.foreground, s.background);
    return {
      ...s,
      ratio,
      passesAA: ratio >= s.minRatioRequired,
      passesAAA: ratio >= 7.0,
    };
  });
}

export const FOCUS_RING_CLASS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F5]";
