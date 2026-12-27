# Twiggy Genie — Phase 09 · Step 9.5: Consumer Food Discovery UX

## Overview

Delivers a full consumer food-discovery shopping experience across `/restaurants`, `/restaurants/[id]`, and `/search`, backed by a dedicated slide-over **Filter Drawer** (`DiscoveryFilterDrawer.tsx`), dataset-exact **Cuisine Chips** (`CuisineChipsBar.tsx`), URL-synced state (`discoveryFilters.ts`), dismissible **Active Filter Pills** (`ActiveFilterPills.tsx`), grounded **RestaurantCard** + **DishCard** views, and strict allergen honesty.

## All 10 Consumer Discovery Capabilities Implemented

1. **Search** — Instant restaurant/dish/cuisine search synchronized with URL query parameters (`?q=&city=&cuisine=&diet=&allergens=&priceBand=&budget=&rating=&eta=&spice=&openOnly=&sort=&page=`).
2. **Slide-Over Filter Drawer (`DiscoveryFilterDrawer.tsx`)** — Accessible `role="dialog"` drawer with Escape-key dismissal covering City (6 cities), Diet (`veg`/`jain`/`eggetarian`/`nonveg`), Allergen exclusions (`CANONICAL_ALLERGENS`), Price band (`₹`–`₹₹₹`), Max dish price (`₹150`/`₹300`/`₹500`), Rating floor (`3.5+`/`4.0+`/`4.5+`), Max Haversine ETA (`25m`/`30m`/`45m`), Spice preference (`Mild`/`Med`/`Spicy`), and Opening status.
3. **Cuisine Chips (`CuisineChipsBar.tsx`)** — Grounded in all 8 verified cuisines across the 120-restaurant dataset (`South Indian`, `North Indian`, `Biryani`, `Chinese`, `Street Food`, `Healthy`, `Desserts`, `Seafood`).
4. **Restaurant Cards + Matching Dishes Preview** — Displays deterministic cuisine photography hero, opening status pill, tabular rating, deterministic Haversine ETA, distance, price range (`₹`–`₹₹₹`), and up to 2 matching dish price chips.
5. **In-Menu Explorer & Dish Details (`/restaurants/[id]`)** — Fixed `restaurantsApi.getMenu()` call with live menu search, max price filter, Available-only & My-Profile toggles, category tabs, Haversine formula display, and grounded Dish Details modal.
6. **Dataset-Grounded Allergen Honesty (`formatHonestAllergenNotice()`)** — Explicitly discloses `"No listed allergens in dataset"` for the `875 / 3,000` dishes with empty `allergens[]` and never fabricates safety guarantees about trace allergens.

## Consumer Discovery UX Architecture Diagram

![Step 9.5 Food Discovery UX](assets/step_9_5_food_discovery_ux.png)
