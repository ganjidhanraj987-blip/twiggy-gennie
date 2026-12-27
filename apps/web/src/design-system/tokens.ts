/**
 * Phase 09 · Step 9.1 — Twiggy Genie Design System Tokens
 *
 * Consumer-grade food commerce aesthetic paired with modern AI SaaS restraint:
 *   - 8 Core Brand Colors: Forest, Fresh, Mint, Cream, Charcoal, White, Citrus, Coral
 *   - 12–20px Border Radius Scale
 *   - Consistent 4px-Base Spacing System
 *   - Restrained Elevation Shadows
 */

export const TWIGGY_BRAND_COLORS = {
  forest: {
    name: "Forest",
    hex: "#14532D",
    hoverHex: "#166534",
    cssVar: "--twiggy-forest",
    role: "Primary brand action, Genie identity, verified safety badges & high-contrast buttons",
  },
  fresh: {
    name: "Fresh",
    hex: "#15803D",
    brightHex: "#16A34A",
    cssVar: "--twiggy-fresh",
    role: "Active status indicators, veg/Jain accents, icon highlights & success states",
  },
  mint: {
    name: "Mint",
    hex: "#DCFCE7",
    borderHex: "#BBF7D0",
    cssVar: "--twiggy-mint",
    role: "Soft positive pills, selected chips, Genie active context surfaces & trust tags",
  },
  cream: {
    name: "Cream",
    hex: "#FAF8F5",
    subtleHex: "#F5F1EB",
    cssVar: "--twiggy-cream",
    role: "Warm editorial page canvas & secondary card surfaces (avoids sterile cold gray)",
  },
  charcoal: {
    name: "Charcoal",
    hex: "#0F172A",
    mutedHex: "#475569",
    cssVar: "--twiggy-charcoal",
    role: "Primary headings, body copy & tabular numeral data with WCAG AAA contrast",
  },
  white: {
    name: "White",
    hex: "#FFFFFF",
    cssVar: "--twiggy-white",
    role: "Primary elevated card surfaces, dialogs, inputs & checkout previews",
  },
  citrus: {
    name: "Citrus",
    hex: "#D97706",
    brightHex: "#F59E0B",
    surfaceHex: "#FFFBEB",
    cssVar: "--twiggy-citrus",
    role: "Ratings stars, clarification cues, budget meter warnings & amber accents",
  },
  coral: {
    name: "Coral",
    hex: "#DC2626",
    brightHex: "#EF4444",
    surfaceHex: "#FEF2F2",
    cssVar: "--twiggy-coral",
    role: "Allergen warnings, policy blocks, spice heat indicators & >₹2,000 alerts",
  },
} as const;

export type TwiggyColorKey = keyof typeof TWIGGY_BRAND_COLORS;

export const TWIGGY_SEMANTIC_TOKENS = {
  background: {
    canvas: "#FAF8F5",
    surface: "#FFFFFF",
    surfaceMuted: "#F5F1EB",
    surfaceAccent: "#DCFCE7",
    surfaceWarning: "#FFFBEB",
    surfaceDanger: "#FEF2F2",
  },
  text: {
    primary: "#0F172A",
    secondary: "#334155",
    muted: "#475569",
    brand: "#14532D",
    onBrand: "#FFFFFF",
    warning: "#92400E",
    danger: "#991B1B",
  },
  border: {
    subtle: "#E5E7EB",
    strong: "#CBD5E1",
    brand: "#BBF7D0",
    warning: "#FDE68A",
    danger: "#FECACA",
  },
} as const;

/**
 * 12–20px consumer-friendly border radius system (plus pill).
 */
export const TWIGGY_RADII = {
  sm: "12px",      // inputs, buttons, chips
  md: "14px",      // inner wells, alerts
  card: "16px",    // restaurant/dish/chat cards
  lg: "18px",      // panels & preview modals
  xl: "20px",      // hero cards & workspace shells
  pill: "9999px",  // badges & status pills
} as const;

/**
 * 4px-base spacing system for consistent rhythm across all 30 screens.
 */
export const TWIGGY_SPACING = {
  1: "4px",
  2: "8px",
  3: "12px",
  4: "16px",
  5: "20px",
  6: "24px",
  8: "32px",
  10: "40px",
  12: "48px",
  16: "64px",
  20: "80px",
  containerMax: "1320px",
  workspaceMax: "1440px",
} as const;

/**
 * Restrained elevation shadows — tactile depth without heavy SaaS drop-shadow clutter.
 */
export const TWIGGY_SHADOWS = {
  none: "none",
  surface: "0 1px 2px 0 rgba(15, 23, 42, 0.04)",
  card: "0 2px 8px -2px rgba(15, 23, 42, 0.06), 0 1px 3px -1px rgba(15, 23, 42, 0.04)",
  elevated: "0 10px 24px -8px rgba(15, 23, 42, 0.10), 0 4px 10px -4px rgba(15, 23, 42, 0.05)",
  popover: "0 16px 36px -12px rgba(15, 23, 42, 0.14), 0 4px 12px -4px rgba(15, 23, 42, 0.06)",
  focusRing: "0 0 0 3px rgba(20, 83, 45, 0.22)",
} as const;

export const TWIGGY_BREAKPOINTS = {
  sm: "640px",
  md: "768px",
  lg: "1024px",
  xl: "1280px",
  "2xl": "1440px",
} as const;

export const TWIGGY_Z_INDEX = {
  base: 0,
  sticky: 20,
  header: 30,
  drawer: 40,
  modal: 50,
  toast: 60,
  tooltip: 70,
} as const;

/**
 * Chat 1 Visual Overhaul — Editorial Accents harmonized from the 12 reference designs:
 * Deep Charcoal-Navy chrome, Twiggy Coral-Orange primary culinary CTA accent,
 * Warm Neutral card surfaces, and Star Gold rating highlights (while preserving
 * all 8 core TWIGGY_BRAND_COLORS & WCAG 2.1 AA contrast ratios).
 */
export const TWIGGY_EDITORIAL_ACCENTS = {
  coralOrange: {
    name: "Twiggy Coral-Orange",
    hex: "#EA580C",
    hoverHex: "#C2410C",
    surfaceHex: "#FFF7ED",
    cssVar: "--twiggy-orange",
    role: "Editorial culinary CTAs, quantity steppers, featured bestseller accents",
  },
  darkNavy: {
    name: "Editorial Dark Navy",
    hex: "#111827",
    elevatedHex: "#1E293B",
    cssVar: "--twiggy-navy",
    role: "Left navigation rail, dark MCP Inspector console & hero overlays",
  },
  warmNeutral: {
    name: "Warm Editorial Neutral",
    hex: "#F7F5F2",
    borderHex: "#E7E2DA",
    cssVar: "--twiggy-neutral",
    role: "Subtle editorial card surfaces and image frames",
  },
  starGold: {
    name: "Rating Gold",
    hex: "#F59E0B",
    cssVar: "--twiggy-gold",
    role: "Lucide Star rating fills (never Unicode star glyphs)",
  },
} as const;
