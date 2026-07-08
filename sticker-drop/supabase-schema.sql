-- Run this in Supabase → SQL Editor → New query

-- Business cards (permanent)
CREATE TABLE IF NOT EXISTS biz_cards (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  title        TEXT,
  company      TEXT,
  bio          TEXT,
  email        TEXT,
  phone        TEXT,
  website      TEXT,
  color        TEXT DEFAULT '#7c3aed',
  sticker_url  TEXT,
  payment      JSONB DEFAULT '{}',
  social       JSONB DEFAULT '{}',
  created_at   BIGINT DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT * 1000
);

-- Disappearing drop links (auto-cleaned after expiry)
CREATE TABLE IF NOT EXISTS drops (
  id            TEXT PRIMARY KEY,
  sticker_url   TEXT NOT NULL,
  name          TEXT DEFAULT 'Sticker',
  emoji         TEXT DEFAULT '✨',
  pack_id       TEXT,
  ttl           TEXT DEFAULT '24h',
  expires_at    BIGINT,
  self_destruct BOOLEAN DEFAULT FALSE,
  destroyed     BOOLEAN DEFAULT FALSE,
  view_count    INTEGER DEFAULT 0,
  created_at    BIGINT DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT * 1000
);

-- Card view analytics (who opened your card and when)
CREATE TABLE IF NOT EXISTS card_views (
  id       BIGSERIAL PRIMARY KEY,
  card_id  TEXT NOT NULL,
  ts       BIGINT NOT NULL,
  ip       TEXT,
  ua       TEXT,
  ref      TEXT,
  device   TEXT DEFAULT 'unknown'
);

CREATE INDEX IF NOT EXISTS card_views_card_id_idx ON card_views(card_id);

-- Disable Row Level Security (server uses service_role key, so this is fine)
ALTER TABLE biz_cards DISABLE ROW LEVEL SECURITY;
ALTER TABLE drops DISABLE ROW LEVEL SECURITY;
ALTER TABLE card_views DISABLE ROW LEVEL SECURITY;
