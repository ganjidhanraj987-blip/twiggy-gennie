import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  TOTAL_INVENTORY_SCREENS,
  TWIGGY_PAGE_INVENTORY,
} from "../../apps/web/src/app/pageInventory";

describe("Phase 09 · Step 9.3 — Complete Page Inventory (8 Navigation Areas)", () => {
  it("covers all 8 navigation areas (A–H) and all 41 screen targets", () => {
    expect(TWIGGY_PAGE_INVENTORY).toHaveLength(8);
    expect(TWIGGY_PAGE_INVENTORY.map((a) => a.code)).toEqual([
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
      "H",
    ]);
    expect(TOTAL_INVENTORY_SCREENS).toBe(41);
  });

  it("verifies every declared Next.js App Router page file exists on disk with a default export", () => {
    for (const area of TWIGGY_PAGE_INVENTORY) {
      for (const relPath of area.routeFiles) {
        const abs = path.resolve(process.cwd(), relPath);
        expect(fs.existsSync(abs), `Missing App Router page: ${relPath}`).toBe(true);
        const src = fs.readFileSync(abs, "utf-8");
        expect(src, `${relPath} must contain a default export`).toMatch(/export\s+default\s+/);
      }
    }

    // Verify branded 404 page exists
    const notFoundPath = path.resolve(process.cwd(), "apps/web/src/app/not-found.tsx");
    expect(fs.existsSync(notFoundPath)).toBe(true);
  });
});
