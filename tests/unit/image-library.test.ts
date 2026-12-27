import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildWarmBlurDataUrl,
  resolveAvatar,
  resolveDishImage,
  resolveHeroImage,
  resolveIllustration,
  resolveRestaurantImage,
  TWIGGY_IMAGE_ASSETS,
  VERIFIED_UNSPLASH_ATTRIBUTIONS,
} from "@twiggy/shared";

const ROOT = process.cwd();
const WEB_PUBLIC = path.resolve(ROOT, "apps/web/public");

describe("Chat 1 — Image Asset Library, Real Photography & Zero-Emoji Design Overhaul", () => {
  it("verifies all 41 registered image assets exist physically on disk in apps/web/public/assets/", () => {
    expect(TWIGGY_IMAGE_ASSETS.length).toBeGreaterThanOrEqual(41);
    expect(VERIFIED_UNSPLASH_ATTRIBUTIONS).toHaveLength(11);

    for (const asset of TWIGGY_IMAGE_ASSETS) {
      const diskPath = path.join(WEB_PUBLIC, asset.storageUrl.replace(/^\//, ""));
      expect(fs.existsSync(diskPath), `Missing local image asset: ${asset.storageUrl}`).toBe(true);
      expect(asset.width).toBeGreaterThan(0);
      expect(asset.height).toBeGreaterThan(0);
      expect(asset.altText.length).toBeGreaterThan(6);
      expect(asset.approvalStatus).toBe("APPROVED");
    }
  });

  it("deterministically resolves dish, restaurant, hero, avatar & illustration visuals with honest representative flags", () => {
    const pb = resolveDishImage("Paneer Biryani (Large)", "Biryani");
    expect(pb.src).toBe("/assets/food/biryani/paneer-biryani.webp");
    expect(pb.isRepresentativePhotography).toBe(true);
    expect(pb.blurDataURL).toContain("data:image/svg+xml;base64,");

    const dosa = resolveDishImage("Mysore Masala Dosa", "South Indian");
    expect(dosa.src).toBe("/assets/food/south-indian/mysore-masala-dosa.jpg");

    const rest = resolveRestaurantImage("R007", "Desserts", "Dosa Junction 7");
    expect(rest.src).toMatch(/^\/assets\/food\/desserts\/.+\.(jpg|jpeg|png|webp)$/);
    expect(rest.altText).toContain("Dosa Junction 7");
    expect(rest.isRepresentativePhotography).toBe(true);

    expect(resolveHeroImage("homepage").src).toBe("/assets/hero/homepage-hero.jpg");
    expect(resolveIllustration("empty-cart").src).toBe("/assets/illustrations/empty-cart.svg");
    expect(resolveAvatar("genie").src).toBe("/assets/avatars/genie-assistant.svg");
    expect(buildWarmBlurDataUrl()).toContain("data:image/svg+xml;base64,");
  });

  it("enforces zero emojis and zero Unicode star glyphs across apps/web/src", () => {
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
    const walk = (dir: string): string[] => {
      const out: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walk(full));
        else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) out.push(full);
      }
      return out;
    };

    const webSrcFiles = walk(path.resolve(ROOT, "apps/web/src"));
    expect(webSrcFiles.length).toBeGreaterThan(50);
    for (const file of webSrcFiles) {
      const txt = fs.readFileSync(file, "utf-8");
      expect(
        emojiRe.test(txt),
        `Found emoji or Unicode symbol in ${path.relative(ROOT, file)}`,
      ).toBe(false);
    }
  });
});
