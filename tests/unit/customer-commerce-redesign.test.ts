import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function readWeb(rel: string): string {
  return fs.readFileSync(path.resolve(ROOT, rel), "utf-8");
}

describe("Chat 2 — Customer Commerce UI Redesign (Reference Images 01–10)", () => {
  it("verifies Home Page renders editorial hero photo, 4-dish mosaic, featured gourmet dishes & all 4 anchors", () => {
    const home = readWeb("apps/web/src/app/page.tsx");
    expect(home).toContain("resolveHeroImage");
    expect(home).toContain("HERO_MOSAIC_DISHES");
    expect(home).toContain("FEATURED_GOURMET_DISHES");
    expect(home).toContain("<TwiggyImage");
    for (const anchor of ['id="how-it-works"', 'id="features"', 'id="discovery"', 'id="mcp"']) {
      expect(home).toContain(anchor);
    }
  });

  it("verifies FoodGo Discovery & Rao's Restaurant Detail use real photography & preserve grounded honesty", () => {
    const disc = readWeb("apps/web/src/app/restaurants/page.tsx");
    expect(disc).toContain("Restaurants nearby");
    expect(disc).toContain("Popular orders today");
    expect(disc).toContain("<TwiggyImage");
    expect(disc).toContain("DiscoveryFilterDrawer");

    const menu = readWeb("apps/web/src/app/restaurants/[id]/page.tsx");
    expect(menu).toContain("Signature Creations");
    expect(menu).toContain("Our Most Celebrated Dishes");
    expect(menu).toContain("resolveRestaurantImage");
    expect(menu).toContain("restaurantsApi.getMenu(");
    expect(menu).toContain("Grounded Allergen & Dietary Disclosure");
  });

  it("verifies YumBites Cart, NutriBite Orders, Route Tracking & CookUnity Taste Profile upgrades", () => {
    const cart = readWeb("apps/web/src/app/cart/page.tsx");
    expect(cart).toContain('resolveIllustration("empty-cart")');
    expect(cart).toContain("Add More Items");
    expect(cart).toContain("Continue to Server Preview");

    const orders = readWeb("apps/web/src/app/orders/page.tsx");
    expect(orders).toContain("Order Summary");
    expect(orders).toContain("Track Your Order");
    expect(orders).toContain("Order Again");
    expect(orders).toContain("mergeLiveOrderUpdateIntoList");

    const track = readWeb("apps/web/src/app/orders/[id]/page.tsx");
    expect(track).toContain('resolveIllustration("delivery-route")');
    expect(track).toContain('resolveAvatar("delivery-partner")');
    expect(track).toContain("connectOrderSseStream");

    const profile = readWeb("apps/web/src/components/profile/ProfileSettingsShell.tsx");
    expect(profile).toContain("Taste Profile & Safety Guardrails");
    expect(profile).toContain("No allergies");
    expect(profile).toContain('resolveAvatar("customer")');
  });
});
