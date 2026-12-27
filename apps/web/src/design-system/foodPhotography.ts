/**
 * Phase 09 · Step 9.1 + Chat 1 Real Food Photography & Asset Management
 *
 * Bridges `@twiggy/shared` curated image library (`apps/web/public/assets/` WebP/SVG
 * + verified Unsplash attribution registry) with cuisine visual themes so every card
 * renders real, responsive, zero-404 food photography with honest attribution.
 */
import {
  resolveAvatar,
  resolveDishImage,
  resolveHeroImage,
  resolveIllustration,
  resolveRestaurantImage,
  type ResolvedFoodVisual,
} from "@twiggy/shared/image-library";

export {
  resolveAvatar,
  resolveDishImage,
  resolveHeroImage,
  resolveIllustration,
  resolveRestaurantImage,
  type ResolvedFoodVisual,
};

export interface CuisineVisualTheme {
  cuisine: string;
  gradientFrom: string;
  gradientTo: string;
  accentHex: string;
  badgeLabel: string;
  altTemplate: string;
  patternHint: "spice" | "leaf" | "bowl" | "flame" | "sweet" | "wave";
  imageSrc: string;
}

export const CUISINE_VISUAL_THEMES: Readonly<Record<string, CuisineVisualTheme>> = {
  "south indian": {
    cuisine: "South Indian",
    gradientFrom: "#14532D",
    gradientTo: "#166534",
    accentHex: "#DCFCE7",
    badgeLabel: "Tiffins & Dosas",
    altTemplate: "Freshly prepared South Indian platter",
    patternHint: "leaf",
    imageSrc: "/assets/food/south-indian/masala-dosa.jpg",
  },
  "north indian": {
    cuisine: "North Indian",
    gradientFrom: "#9A3412",
    gradientTo: "#C2410C",
    accentHex: "#FFEDD5",
    badgeLabel: "Tandoor & Curries",
    altTemplate: "Aromatic North Indian curry and breads",
    patternHint: "flame",
    imageSrc: "/assets/food/north-indian/paneer-butter-masala.jpg",
  },
  biryani: {
    cuisine: "Biryani",
    gradientFrom: "#78350F",
    gradientTo: "#B45309",
    accentHex: "#FEF3C7",
    badgeLabel: "Dum Biryani",
    altTemplate: "Slow-cooked fragrant dum biryani",
    patternHint: "spice",
    imageSrc: "/assets/food/biryani/hyderabadi-biryani.jpg",
  },
  chinese: {
    cuisine: "Chinese",
    gradientFrom: "#991B1B",
    gradientTo: "#B91C1C",
    accentHex: "#FEE2E2",
    badgeLabel: "Wok & Noodles",
    altTemplate: "Wok-tossed Indo-Chinese noodles and dumplings",
    patternHint: "flame",
    imageSrc: "/assets/food/chinese/hakka-noodles.jpg",
  },
  "street food": {
    cuisine: "Street Food",
    gradientFrom: "#B45309",
    gradientTo: "#D97706",
    accentHex: "#FEF3C7",
    badgeLabel: "Chaat & Snacks",
    altTemplate: "Crisp tangy Indian street chaat platter",
    patternHint: "spice",
    imageSrc: "/assets/food/street-food/pani-puri.jpg",
  },
  desserts: {
    cuisine: "Desserts",
    gradientFrom: "#831843",
    gradientTo: "#BE185D",
    accentHex: "#FCE7F3",
    badgeLabel: "Mithai & Sweets",
    altTemplate: "Traditional Indian mithai and artisanal sweets",
    patternHint: "sweet",
    imageSrc: "/assets/food/desserts/gulab-jamun.jpg",
  },
  healthy: {
    cuisine: "Healthy",
    gradientFrom: "#065F46",
    gradientTo: "#047857",
    accentHex: "#D1FAE5",
    badgeLabel: "Salads & Bowls",
    altTemplate: "Fresh seasonal protein and grain bowl",
    patternHint: "bowl",
    imageSrc: "/assets/food/healthy/quinoa-salad.jpg",
  },
  seafood: {
    cuisine: "Seafood",
    gradientFrom: "#1E3A8A",
    gradientTo: "#1D4ED8",
    accentHex: "#DBEAFE",
    badgeLabel: "Coastal Catch",
    altTemplate: "Coastal spiced seafood specialty",
    patternHint: "wave",
    imageSrc: "/assets/food/seafood/prawn-curry.jpg",
  },
  continental: {
    cuisine: "Continental",
    gradientFrom: "#334155",
    gradientTo: "#475569",
    accentHex: "#F1F5F9",
    badgeLabel: "Bistro & Grill",
    altTemplate: "Contemporary continental bistro dish",
    patternHint: "bowl",
    imageSrc: "/assets/food/healthy/grilled-chicken-bowl.webp",
  },
  italian: {
    cuisine: "Italian",
    gradientFrom: "#991B1B",
    gradientTo: "#15803D",
    accentHex: "#FEF2F2",
    badgeLabel: "Wood-Fired & Pasta",
    altTemplate: "Handcrafted Italian pasta and flatbread",
    patternHint: "leaf",
    imageSrc: "/assets/food/north-indian/paneer-butter-masala.jpg",
  },
};

const DEFAULT_CUISINE_THEME: CuisineVisualTheme = {
  cuisine: "Signature Kitchen",
  gradientFrom: "#14532D",
  gradientTo: "#0F172A",
  accentHex: "#DCFCE7",
  badgeLabel: "Chef Special",
  altTemplate: "Freshly plated regional dish",
  patternHint: "leaf",
  imageSrc: "/assets/restaurants/restaurant-placeholder.jpg",
};

export function getCuisineVisualTheme(cuisine: string): CuisineVisualTheme {
  const key = cuisine.trim().toLowerCase();
  if (CUISINE_VISUAL_THEMES[key]) {
    return CUISINE_VISUAL_THEMES[key]!;
  }
  for (const [k, theme] of Object.entries(CUISINE_VISUAL_THEMES)) {
    if (key.includes(k)) return theme;
  }
  return DEFAULT_CUISINE_THEME;
}

export function buildFoodHeroBackground(cuisine: string): string {
  const theme = getCuisineVisualTheme(cuisine);
  return `linear-gradient(135deg, ${theme.gradientFrom} 0%, ${theme.gradientTo} 100%)`;
}
