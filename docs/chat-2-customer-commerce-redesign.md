# Twiggy Genie — Visual Overhaul · Chat 2: Customer Commerce UI Redesign (Reference Images 01–10)

## Overview

Elevates all **6 core customer-facing commerce screens** in `apps/web` to match the editorial visual craftsmanship of Reference Images 01–10 (Spicy Vihaar, Gastronomie, Aahaaram, FoodGo, Rao's & Co., YumBites, Shuvon Khan, NutriBite, and CookUnity) using `<TwiggyImage>` real bundled photography, Framer Motion transitions, Lucide SVG icons, and zero emojis — while preserving 100% of backend API contracts, PolicyEngine disclosures, SSE live updates, and Playwright E2E selectors.

## Redesigned Customer Surfaces

1. **Editorial Home (`/`):** Dark-navy hero over `homepage-hero.webp`, integrated city + food search bar, floating 4-dish Indian food mosaic (`Hyderabadi Biryani`, `Mysore Masala Dosa`, `Paneer Butter Masala`, `Gulab Jamun`), 4-column Featured Gourmet Dishes grid, and all 4 mandatory anchored sections (`#how-it-works`, `#features`, `#discovery`, `#mcp`).
2. **FoodGo Restaurant Discovery (`/restaurants`):** City dropdown + search + Filter Drawer + Cuisine Chips + compact horizontal **Restaurants nearby** strip + `RestaurantCard` photo grid + 3-column **Popular orders today** clickable dish showcase.
3. **Rao's & Co. Restaurant Detail (`/restaurants/[id]`):** Full-bleed real cover photograph, warm-cream **Signature Creations** spotlight (`BESTSELLER` / `SIGNATURE`), grounded allergen disclosure, and real-photo `DishCard` grids + photo-backed dish detail modal.
4. **YumBites Cart (`/cart`):** Clean 2-column layout, custom `empty-cart.svg` illustration, circular-photo `CartItem` rows with coral-orange steppers, dashed **Add More Items** CTA, `BudgetGuardrailMeter`, and server-verified checkout handoff.
5. **NutriBite Orders & Live Tracking (`/orders`, `/orders/[id]`):** 4-tab status filter (`All Orders`, `Ongoing`, `Completed`, `Cancelled`), circular dish photos on every row, `Order Again` & `View Details`, right-hand **Order Summary** KPIs & **Track Your Order** lookup, plus `delivery-route.svg` dispatch banner on `/orders/[id]`.
6. **CookUnity Taste Profile (`/profile`):** Editorial Taste Profile banner with customer avatar + 1-click **No allergies** clear pill alongside visual dietary cards and canonical allergen toggles.

## Chat 2 Redesign Blueprint

![Chat 2 Customer Commerce UI Redesign](assets/chat_2_customer_commerce_redesign.png)
