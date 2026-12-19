-- Builders. A row exists only once someone has finished sign-up, so a person
-- who signs in and leaves has nothing stored here.
-- All timestamps are Unix milliseconds. JSON columns hold short string lists.
CREATE TABLE users (
  id TEXT PRIMARY KEY, -- Supabase Auth user id
  email TEXT NOT NULL,
  handle TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  based TEXT NOT NULL CHECK (based IN ('sa', 'abroad')),
  province TEXT,
  city TEXT NOT NULL DEFAULT '',
  country TEXT, -- only for South Africans abroad
  links TEXT NOT NULL DEFAULT '[]',
  now_building TEXT NOT NULL DEFAULT '',
  open_to TEXT NOT NULL DEFAULT '[]',
  accent TEXT NOT NULL DEFAULT 'lime',
  banner TEXT NOT NULL DEFAULT 'grid',
  banner_key TEXT,
  layout TEXT NOT NULL DEFAULT 'list' CHECK (layout IN ('list', 'grid', 'spotlight')),
  avatar_key TEXT,
  notify_replies INTEGER NOT NULL DEFAULT 1,
  notify_launches INTEGER NOT NULL DEFAULT 1,
  notify_weekly INTEGER NOT NULL DEFAULT 0, -- marketing needs opt-in under POPIA
  suspended_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK ((based = 'sa' AND province IS NOT NULL) OR (based = 'abroad' AND country IS NOT NULL))
);

CREATE INDEX users_province ON users (province);
