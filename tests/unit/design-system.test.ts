import { describe, expect, it } from "vitest";
import {
  auditDesignSystemContrast,
  buildFoodHeroBackground,
  contrastRatio,
  CUISINE_VISUAL_THEMES,
  formatEtaMinutes,
  formatInr,
  formatPriceBand,
  formatRating,
  getCuisineVisualTheme,
  TWIGGY_BRAND_COLORS,
  TWIGGY_FONT_FAMILIES,
  TWIGGY_MOTION,
  TWIGGY_RADII,
  TWIGGY_SHADOWS,
  TWIGGY_TYPE_SCALE,
} from "../../apps/web/src/design-system";

describe("Phase 09 · Step 9.1 — Twiggy Genie Premium Design System", () => {
  it("defines all 8 core brand colors, Geist/Inter typography, 12–20px radii & restrained shadows", () => {
    expect(Object.keys(TWIGGY_BRAND_COLORS)).toEqual([
      "forest",
      "fresh",
      "mint",
      "cream",
      "charcoal",
      "white",
      "citrus",
      "coral",
    ]);

    expect(TWIGGY_FONT_FAMILIES.sans).toContain("Geist");
    expect(TWIGGY_FONT_FAMILIES.sans).toContain("Inter");
    expect(TWIGGY_TYPE_SCALE.body?.size).toBe("0.9375rem");
    expect(TWIGGY_TYPE_SCALE.data?.usage).toContain("tabular-nums");

    // Verify 12–20px radius contract
    for (const key of ["sm", "md", "card", "lg", "xl"] as const) {
      const px = parseInt(TWIGGY_RADII[key], 10);
      expect(px).toBeGreaterThanOrEqual(12);
      expect(px).toBeLessThanOrEqual(20);
    }

    expect(TWIGGY_SHADOWS.card).toContain("rgba(15, 23, 42");
    expect(TWIGGY_MOTION.respectsReducedMotion).toBe(true);
  });

  it("verifies WCAG 2.1 AA contrast (>= 4.5:1) across all 9 core foreground/background pairs", () => {
    const audit = auditDesignSystemContrast();
    expect(audit).toHaveLength(9);

    for (const pair of audit) {
      expect(
        pair.ratio,
        `${pair.label} contrast ${pair.ratio}:1 < ${pair.minRatioRequired}`,
      ).toBeGreaterThanOrEqual(pair.minRatioRequired);
      expect(pair.passesAA).toBe(true);
    }

    // Sanity check exact white-on-black upper bound
    expect(contrastRatio("#FFFFFF", "#000000")).toBe(21);
  });

  it("formats tabular Indian currency, ETA, ratings, price bands & cuisine photography themes cleanly", () => {
    expect(formatInr(300)).toBe("₹300");
    expect(formatInr(2450)).toBe("₹2,450");
    expect(formatEtaMinutes(24.4)).toBe("24 min");
    expect(formatRating(4.6)).toBe("4.6");
    expect(formatPriceBand(3)).toBe("₹₹₹");

    expect(Object.keys(CUISINE_VISUAL_THEMES).length).toBeGreaterThanOrEqual(10);
    expect(getCuisineVisualTheme("South Indian").badgeLabel).toBe("Tiffins & Dosas");
    expect(getCuisineVisualTheme("Hyderabadi Biryani").cuisine).toBe("Biryani");
    expect(buildFoodHeroBackground("Desserts")).toContain("linear-gradient(");
  });
});
