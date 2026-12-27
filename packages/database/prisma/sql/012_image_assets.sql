-- ==============================================================================
-- Twiggy Genie — Chat 1 Image Asset Management Tables (PostgreSQL 16)
-- Implements ImageAsset, RestaurantImage & DishImage with attribution, license
-- tracking, approval workflow, and referential integrity to restaurants/dishes.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS image_assets (
  id TEXT PRIMARY KEY,
  asset_key TEXT NOT NULL UNIQUE,
  storage_url TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  file_size INTEGER NOT NULL DEFAULT 0 CHECK (file_size >= 0),
  attribution TEXT NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'APPROVED'
    CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS restaurant_images (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  image_type TEXT NOT NULL DEFAULT 'cover'
    CHECK (image_type IN ('cover', 'interior', 'thumbnail', 'representative')),
  source TEXT NOT NULL DEFAULT 'curated_local',
  source_url TEXT,
  photographer TEXT NOT NULL,
  licence_reference TEXT NOT NULL,
  alt_text TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_restaurant_images_restaurant
  ON restaurant_images (restaurant_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_restaurant_images_primary
  ON restaurant_images (restaurant_id)
  WHERE is_primary = TRUE;

CREATE TABLE IF NOT EXISTS dish_images (
  id TEXT PRIMARY KEY,
  dish_id TEXT NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'curated_local',
  source_url TEXT,
  photographer TEXT NOT NULL,
  licence_reference TEXT NOT NULL,
  alt_text TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dish_images_dish
  ON dish_images (dish_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_dish_images_primary
  ON dish_images (dish_id)
  WHERE is_primary = TRUE;
