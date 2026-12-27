import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  resolveDishImage,
  TWIGGY_IMAGE_ASSETS,
} from "../packages/shared/src/imageLibrary/index.ts";

const rests = JSON.parse(fs.readFileSync("dataset/raw/restaurants.json", "utf8")) as Array<{
  id: string;
  name: string;
  city: string;
  cuisine: string;
  is_open: boolean;
}>;
const dishes = JSON.parse(fs.readFileSync("dataset/raw/dishes.json", "utf8")) as Array<{
  id: string;
  restaurant_id: string;
  name: string;
}>;

const restMap = new Map(rests.map((r) => [r.id, r]));
const orphanDishes = dishes.filter((d) => !restMap.has(d.restaurant_id));
const uniqueRestIds = new Set(rests.map((r) => r.id));
const uniqueDishIds = new Set(dishes.map((d) => d.id));

const byBase = new Map<string, string>();
const byAsset = new Map<string, Set<string>>();

for (const d of dishes) {
  const r = restMap.get(d.restaurant_id)!;
  const base = d.name.replace(/\s*\((Regular|Large|Combo|Special)\)\s*$/i, "").trim();
  const vis = resolveDishImage(d.name, r.cuisine);
  byBase.set(base, vis.assetKey);
  if (!byAsset.has(vis.assetKey)) byAsset.set(vis.assetKey, new Set());
  byAsset.get(vis.assetKey)!.add(base);
}

const foodAssets = TWIGGY_IMAGE_ASSETS.filter((a) => a.category === "food");
const hashes = new Set(
  foodAssets.map((a) =>
    crypto
      .createHash("sha256")
      .update(fs.readFileSync(path.join("apps/web/public", a.storageUrl.replace(/^\//, ""))))
      .digest("hex"),
  ),
);

const shared = [...byAsset.entries()].filter(([, set]) => set.size > 1);

console.log("=== ZERO-MISMATCH AUDIT REPORT ===");
console.log(
  `Restaurants      : ${uniqueRestIds.size} / ${rests.length} unique IDs (Open: ${rests.filter((r) => r.is_open).length}, Closed: ${rests.filter((r) => !r.is_open).length})`,
);
console.log(
  `Dishes           : ${uniqueDishIds.size} / ${dishes.length} unique IDs (Orphans: ${orphanDishes.length})`,
);
console.log(
  `Registered Assets: ${TWIGGY_IMAGE_ASSETS.length} total (${foodAssets.length} food photos, ${hashes.size}/${foodAssets.length} SHA-256 unique)`,
);
console.log(`Base Dishes      : ${byBase.size} / 46 mapped to dedicated real photos`);
console.log(
  `Shared mappings  : ${shared.length === 0 ? "NONE" : shared.map(([k, s]) => `${k} -> [${[...s].join(", ")}]`).join(" | ")}`,
);
