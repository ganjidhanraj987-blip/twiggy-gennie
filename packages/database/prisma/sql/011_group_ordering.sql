-- Phase 10 · Step 10.5 — Group Ordering Extension Tables & Indexes
-- Preserves all 18 core Prisma commerce tables intact while providing production SQL DDL
-- for persistent shared group carts, shareable invite codes & participant authorization.

CREATE TABLE IF NOT EXISTS group_orders (
  id                         TEXT PRIMARY KEY,
  title                      TEXT NOT NULL,
  invite_code                TEXT NOT NULL UNIQUE,
  status                     TEXT NOT NULL DEFAULT 'OPEN',
  host_user_id               TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  restaurant_id              TEXT NOT NULL REFERENCES restaurants(id),
  max_participants           INTEGER NOT NULL DEFAULT 12,
  per_participant_budget_inr INTEGER,
  version                    INTEGER NOT NULL DEFAULT 1,
  cart_hash                  TEXT NOT NULL,
  placed_order_id            TEXT UNIQUE REFERENCES orders(id),
  expires_at                 TIMESTAMPTZ NOT NULL,
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS group_order_participants (
  id        TEXT PRIMARY KEY,
  group_id  TEXT NOT NULL REFERENCES group_orders(id) ON DELETE CASCADE,
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role      TEXT NOT NULL DEFAULT 'PARTICIPANT',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS group_order_items (
  id                  TEXT PRIMARY KEY,
  group_id            TEXT NOT NULL REFERENCES group_orders(id) ON DELETE CASCADE,
  participant_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  dish_id             TEXT NOT NULL REFERENCES dishes(id),
  quantity            INTEGER NOT NULL CHECK (quantity > 0),
  note                TEXT,
  added_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_group_orders_host_status
  ON group_orders (host_user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_group_participants_user
  ON group_order_participants (user_id, group_id);

CREATE INDEX IF NOT EXISTS idx_group_items_group_participant
  ON group_order_items (group_id, participant_user_id);
