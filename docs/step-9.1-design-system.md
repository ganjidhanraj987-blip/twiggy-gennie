# Twiggy Genie — Phase 09 · Step 9.1: Premium Design System

## Overview

Establishes Twiggy Genie's unified consumer food-commerce + AI SaaS **Design System** inside `apps/web/src/design-system/`, `apps/web/tailwind.config.ts`, `apps/web/src/app/globals.css`, and `apps/web/src/app/layout.tsx`, plus a live interactive **Design System Showcase** at `/design-system`.

## Eight Core Brand Color Tokens (WCAG 2.1 AA Verified)

| Token        | Hex       | CSS Variable        | Role                                                                                        |
| :----------- | :-------- | :------------------ | :------------------------------------------------------------------------------------------ |
| **Forest**   | `#14532D` | `--twiggy-forest`   | Primary CTA, Genie identity, verified safety badges (`9.42:1` with White)                   |
| **Fresh**    | `#15803D` | `--twiggy-fresh`    | Active status indicators, veg/Jain accents (`5.14:1` on White)                              |
| **Mint**     | `#DCFCE7` | `--twiggy-mint`     | Soft positive pills, Genie context highlights (`8.44:1` with Forest)                        |
| **Cream**    | `#FAF8F5` | `--twiggy-cream`    | Warm editorial canvas & secondary card surfaces (`16.95:1` with Charcoal)                   |
| **Charcoal** | `#0F172A` | `--twiggy-charcoal` | Primary headings, body copy & tabular numeral data (`17.85:1` on White)                     |
| **White**    | `#FFFFFF` | `--twiggy-white`    | Primary elevated card surfaces, dialogs & checkout previews                                 |
| **Citrus**   | `#D97706` | `--twiggy-citrus`   | Rating stars, clarification cues, budget meter warnings (`7.08:1` Amber-on-Citrus)          |
| **Coral**    | `#DC2626` | `--twiggy-coral`    | Allergen warnings, policy blocks, spice heat & `>₹2,000` alerts (`6.95:1` Crimson-on-Coral) |

## Typography, Surfaces, Motion & Food Photography

- **Typography (`typography.ts` + `layout.tsx`):** `Inter` / `Geist` sans + `JetBrains Mono` / `Geist Mono` loaded via `next/font/google`, compact bold headings, comfortable `15px` body copy, and mandatory `.tabular-nums` (`formatInr()`, `formatEtaMinutes()`, `formatRating()`, `formatPriceBand()`).
- **Border Radius & Spacing (`tokens.ts`):** `12px` (`twiggy-sm`) → `14px` (`twiggy-md`) → `16px` (`card`) → `18px` (`twiggy-lg`) → `20px` (`twiggy-xl`) + `4px`-base spacing scale + restrained elevation shadows.
- **Accessibility (`accessibility.ts` + `globals.css`):** Exact WCAG 2.1 AA/AAA runtime contrast auditor (`9/9` pairs pass AA, `7/9` pass AAA), `:focus-visible` Forest rings, skip-to-content link, and `@media (prefers-reduced-motion: reduce)` guard.
- **Grounded Food Photography (`foodPhotography.ts`):** 10 deterministic cuisine themes (`South Indian`, `North Indian`, `Biryani`, `Chinese`, `Street Food`, `Desserts`, `Seafood`, `Healthy`, `Italian`, `Fast Food`) with zero broken image placeholders and strictly dataset-grounded dietary/allergen labels.

## Visual Token & Contrast Specimen

![Step 9.1 Design System](assets/step_9_1_design_system.png)
