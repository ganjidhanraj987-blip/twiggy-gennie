# Twiggy Genie — Image Asset Library, Licensing & Optimization Guide (`IMAGE_ASSETS.md`)

## 1. Visual Policy: Real Food Imagery, Zero Emoji Substitutes

- No food-related interface uses emojis or Unicode star glyphs (`★`) as substitutes for food photography, cuisine thumbnails, avatars, or empty-state illustrations.
- Interface actions use crisp **Lucide React SVG icons**; food & restaurant cards use **curated WebP photography** delivered through `<TwiggyImage>` (`next/image` with AVIF/WebP negotiation, blur placeholders, explicit dimensions for zero CLS, and automatic error fallback).
- **Representative Photography Honesty Rule:** Because the competition dataset contains generic synthetic restaurant names (`R001..R120`), every restaurant and dish card carries `isRepresentativePhotography: true` and displays a subtle `Representative photo` pill rather than falsely claiming an unrelated storefront photo.

## 2. Local Asset Bundle (`apps/web/public/assets/` — 41 Files)

| Directory                          | Format |      Dimensions       | Assets Included                                                                                                                       |
| :--------------------------------- | :----: | :-------------------: | :------------------------------------------------------------------------------------------------------------------------------------ |
| `public/assets/branding/`          |  SVG   |   `220×48`, `64×64`   | `twiggy-logo.svg`, `twiggy-symbol.svg`                                                                                                |
| `public/assets/hero/`              |  WebP  |      `1600×900`       | `homepage-hero.webp`, `genie-hero.webp`, `promotional-banner.webp`                                                                    |
| `public/assets/food/<8 cuisines>/` |  WebP  | `600×400` & `400×300` | `24` curated dish plates across `biryani`, `south-indian`, `north-indian`, `chinese`, `street-food`, `desserts`, `healthy`, `seafood` |
| `public/assets/restaurants/`       |  WebP  |       `600×400`       | `restaurant-placeholder.webp` + `3` warm interior scenes (`dining-warm`, `kitchen-copper`, `tiffin-counter`)                          |
| `public/assets/avatars/`           |  SVG   |        `80×80`        | `customer-default.svg`, `genie-assistant.svg`, `delivery-partner.svg`                                                                 |
| `public/assets/illustrations/`     |  SVG   | `240×160` / `320×140` | `empty-cart`, `empty-orders`, `delivery-route`, `genie-ai-spark`, `safety-shield`                                                     |

## 3. Database Image Tables (`packages/database/prisma/sql/012_image_assets.sql`)

- `image_assets` (`id`, `asset_key`, `storage_url`, `mime_type`, `width`, `height`, `file_size`, `attribution`, `approval_status`)
- `restaurant_images` (`id`, `restaurant_id`, `image_url`, `image_type`, `source`, `source_url`, `photographer`, `licence_reference`, `alt_text`, `is_primary`)
- `dish_images` (`id`, `dish_id`, `image_url`, `source`, `source_url`, `photographer`, `licence_reference`, `alt_text`, `is_primary`)

## 4. Verified Unsplash Attribution Register (`VERIFIED_UNSPLASH_ATTRIBUTIONS`)

All `11` optional Unsplash photography references stored in `packages/shared/src/imageLibrary/catalog.ts` link to verified Unsplash photo pages under the **Unsplash License** with explicit photographer credits (Steve Tsang, Mohammad Fahim, Zoshua Colah, Imad 786, Kalyani Akella, Pop & Zebra, Umair Ali Asad, Diego Arenas de Rodrigo). Remote domains (`images.unsplash.com`, `res.cloudinary.com`) are allowlisted in `apps/web/next.config.ts`.
