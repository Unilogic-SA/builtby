-- "Shipped" posts on an app page that also show in Latest.
CREATE TABLE updates (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL REFERENCES apps (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  shipped_on TEXT NOT NULL, -- South African date
  created_at INTEGER NOT NULL,
  UNIQUE (app_id, shipped_on) -- one a day, so nobody floods Latest
);

CREATE INDEX updates_latest ON updates (created_at);

CREATE TABLE companies (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  about TEXT NOT NULL DEFAULT '',
  url TEXT,
  province TEXT,
  city TEXT NOT NULL DEFAULT '',
  logo_key TEXT,
  removed_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE company_members (
  company_id TEXT NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active')),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (company_id, user_id)
) WITHOUT ROWID;

CREATE INDEX company_members_user ON company_members (user_id);

ALTER TABLE apps ADD COLUMN company_id TEXT REFERENCES companies (id) ON DELETE SET NULL;
CREATE INDEX apps_company ON apps (company_id);
