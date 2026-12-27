import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  TOTAL_CANONICAL_COMPONENTS,
  TWIGGY_COMPONENT_GROUPS,
} from "../../apps/web/src/components/registry";
import { vegTypeToBadgeKind } from "../../apps/web/src/components/food/FoodBadge";

describe("Phase 09 · Step 9.2 — Reusable Component Architecture", () => {
  it("registers all 9 mandatory roadmap component groups and all 29 canonical components", () => {
    expect(TWIGGY_COMPONENT_GROUPS).toHaveLength(9);
    expect(TOTAL_CANONICAL_COMPONENTS).toBe(29);

    const byGroup = Object.fromEntries(
      TWIGGY_COMPONENT_GROUPS.map((g) => [g.group, [...g.components]]),
    );

    expect(byGroup).toEqual({
      Layout: ["AppShell", "Sidebar", "Header", "Footer"],
      Navigation: ["Breadcrumb", "Tabs", "MobileNav"],
      Forms: ["Input", "Select", "Checkbox", "Radio"],
      Feedback: ["Toast", "Alert", "Modal", "Tooltip"],
      Food: ["RestaurantCard", "DishCard", "FoodBadge"],
      AI: ["ChatMessage", "ChatInput", "ToolTrace"],
      Commerce: ["CartItem", "PriceSummary", "CheckoutPreview"],
      Orders: ["OrderTimeline", "OrderStatus"],
      Data: ["Table", "Pagination", "EmptyState"],
    });
  });

  it("verifies every canonical component file & group barrel exists on disk with clean exports", () => {
    const rootBarrel = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/index.ts"),
      "utf-8",
    );

    for (const group of TWIGGY_COMPONENT_GROUPS) {
      const dirAbs = path.resolve(process.cwd(), group.directory);
      expect(
        fs.existsSync(path.join(dirAbs, "index.ts")),
        `Missing barrel in ${group.directory}`,
      ).toBe(true);
      expect(rootBarrel).toContain(`export * from "./${group.id}";`);

      const groupBarrel = fs.readFileSync(path.join(dirAbs, "index.ts"), "utf-8");
      for (const comp of group.components) {
        const compPath = path.join(dirAbs, `${comp}.tsx`);
        expect(fs.existsSync(compPath), `Missing component file: ${compPath}`).toBe(true);
        const src = fs.readFileSync(compPath, "utf-8");
        expect(src, `${comp}.tsx must export ${comp}`).toMatch(
          new RegExp(`export\\s+(?:function|const)\\s+${comp}\\b`),
        );
        expect(groupBarrel, `${group.directory}/index.ts must re-export ./${comp}`).toContain(
          `./${comp}`,
        );
      }
    }
  });

  it("verifies DishCard & FoodBadge preserve dataset-grounded dietary/allergen honesty", () => {
    expect(vegTypeToBadgeKind("veg")).toBe("veg");
    expect(vegTypeToBadgeKind("egg")).toBe("egg");
    expect(vegTypeToBadgeKind("nonveg")).toBe("nonveg");

    const dishCardSrc = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/food/DishCard.tsx"),
      "utf-8",
    );
    expect(dishCardSrc).toContain("dish.allergenNotice");
    expect(dishCardSrc).toContain("dish.isEligibleForUser");
    expect(dishCardSrc.toLowerCase()).not.toContain('"allergen-free"');
  });
});
