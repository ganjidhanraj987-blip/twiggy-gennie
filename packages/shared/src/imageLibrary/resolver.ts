import { TWIGGY_IMAGE_ASSETS } from "./catalog";
import type { ImageAssetRecord, ResolvedFoodVisual } from "./types";

const ASSET_BY_KEY = new Map<string, ImageAssetRecord>(
  TWIGGY_IMAGE_ASSETS.map((a) => [a.assetKey, a]),
);

const FOOD_ASSETS = TWIGGY_IMAGE_ASSETS.filter((a) => a.category === "food");

const DEFAULT_CUISINE_KEY: Readonly<Record<string, string>> = {
  biryani: "food/biryani/hyderabadi-biryani",
  "south indian": "food/south-indian/masala-dosa",
  "north indian": "food/north-indian/paneer-butter-masala",
  chinese: "food/chinese/hakka-noodles",
  "street food": "food/street-food/pani-puri",
  desserts: "food/desserts/gulab-jamun",
  healthy: "food/healthy/quinoa-salad",
  seafood: "food/seafood/prawn-curry",
};

/**
 * Generates an inline low-overhead SVG blur placeholder (`data:image/svg+xml;base64,...`)
 * for instant progressive rendering in Next.js `<Image placeholder="blur" />`.
 */
export function buildWarmBlurDataUrl(primaryHex = "#1E293B", accentHex = "#EA580C"): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 10"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${primaryHex}"/><stop offset="100%" stop-color="${accentHex}"/></linearGradient></defs><rect width="16" height="10" fill="url(#g)"/></svg>`;
  const encoded =
    typeof Buffer !== "undefined"
      ? Buffer.from(svg).toString("base64")
      : typeof btoa !== "undefined"
        ? btoa(svg)
        : "";
  return `data:image/svg+xml;base64,${encoded}`;
}

function toResolvedVisual(
  asset: ImageAssetRecord,
  customAlt?: string,
  fallbackSrc = "/assets/restaurants/restaurant-placeholder.jpg",
): ResolvedFoodVisual {
  return {
    assetKey: asset.assetKey,
    src: asset.storageUrl,
    fallbackSrc,
    blurDataURL: buildWarmBlurDataUrl("#0F172A", "#9A3412"),
    width: asset.width,
    height: asset.height,
    altText: customAlt ?? asset.altText,
    attribution: asset.attribution,
    source: asset.source,
    licenseReference: asset.licenseReference,
    isRepresentativePhotography: asset.isRepresentativePhotography,
    representativeCaption: asset.isRepresentativePhotography
      ? "Representative cuisine imagery"
      : "Twiggy Genie first-party visual",
  };
}

/**
 * Deterministically maps any dataset dish name + optional cuisine to an approved,
 * zero-404 food photograph from `TWIGGY_IMAGE_ASSETS`.
 */
export function resolveDishImage(dishName: string, cuisine?: string | null): ResolvedFoodVisual {
  const lower = dishName.toLowerCase();

  const normCuisineHint = (cuisine ?? "").trim().toLowerCase();

  // 1. Exact dish keyword match (with cuisine affinity tie-breaker so 0 cross-cuisine mismatches occur)
  let bestAsset: ImageAssetRecord | null = null;
  let bestScore = 0;
  for (const asset of FOOD_ASSETS) {
    const cuisineBonus =
      normCuisineHint && (asset.cuisineTag ?? "").toLowerCase() === normCuisineHint ? 100 : 0;
    for (const kw of asset.dishKeywords ?? []) {
      if (lower.includes(kw)) {
        const candidateScore = kw.length + cuisineBonus;
        if (candidateScore > bestScore) {
          bestScore = candidateScore;
          bestAsset = asset;
        }
      }
    }
  }

  if (bestAsset) {
    return toResolvedVisual(bestAsset, `${dishName} — representative plated dish photo`);
  }

  // 2. Fallback to cuisine primary image
  const normCuisine = (cuisine ?? "").trim().toLowerCase();
  const cuisineKey = DEFAULT_CUISINE_KEY[normCuisine] ?? "food/north-indian/paneer-butter-masala";
  const fallbackAsset = ASSET_BY_KEY.get(cuisineKey) ?? FOOD_ASSETS[0]!;
  return toResolvedVisual(
    fallbackAsset,
    `${dishName} — representative ${cuisine ?? "Indian"} dish photo`,
  );
}

/**
 * Deterministically maps any dataset restaurant (`R001`..`R120`) + cuisine to a curated
 * representative food/kitchen cover image (never falsely claims an unrelated photo is a
 * verified storefront photograph).
 */
export function resolveRestaurantImage(
  restaurantId: string,
  cuisine: string,
  restaurantName?: string,
): ResolvedFoodVisual {
  const normCuisine = cuisine.trim().toLowerCase();
  const matching = FOOD_ASSETS.filter(
    (a) => a.mimeType !== "image/svg+xml" && (a.cuisineTag ?? "").toLowerCase() === normCuisine,
  );

  // Stable numeric hash from restaurantId (e.g. R037 -> 37) for visual variety across cards
  const digits = Number.parseInt(restaurantId.replace(/\D/g, ""), 10);
  const hashIdx = Number.isFinite(digits) ? Math.abs(digits) : restaurantId.length;

  let chosen: ImageAssetRecord | undefined;
  if (matching.length > 0) {
    chosen = matching[hashIdx % matching.length];
  } else {
    const key = DEFAULT_CUISINE_KEY[normCuisine] ?? "restaurants/restaurant-placeholder";
    chosen = ASSET_BY_KEY.get(key);
  }

  const finalAsset = chosen ?? ASSET_BY_KEY.get("restaurants/restaurant-placeholder")!;
  const alt = restaurantName
    ? `${restaurantName} — representative ${cuisine} culinary photograph`
    : finalAsset.altText;
  return toResolvedVisual(finalAsset, alt);
}

export function resolveHeroImage(
  variant: "homepage" | "genie" | "promo" = "homepage",
): ResolvedFoodVisual {
  const key =
    variant === "genie"
      ? "hero/genie-hero"
      : variant === "promo"
        ? "hero/promotional-banner"
        : "hero/homepage-hero";
  const asset = ASSET_BY_KEY.get(key) ?? ASSET_BY_KEY.get("hero/homepage-hero")!;
  return toResolvedVisual(asset);
}

export function resolveIllustration(
  name: "empty-cart" | "empty-orders" | "delivery-route" | "genie-ai-spark" | "safety-shield",
): ResolvedFoodVisual {
  const asset = ASSET_BY_KEY.get(`illustrations/${name}`)!;
  return toResolvedVisual(asset);
}

export function resolveAvatar(
  role: "customer" | "genie" | "delivery-partner" = "customer",
): ResolvedFoodVisual {
  const key =
    role === "genie"
      ? "avatars/genie-assistant"
      : role === "delivery-partner"
        ? "avatars/delivery-partner"
        : "avatars/customer-default";
  const asset = ASSET_BY_KEY.get(key)!;
  return toResolvedVisual(asset);
}
