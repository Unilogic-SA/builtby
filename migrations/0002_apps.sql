CREATE TABLE apps (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
  owner_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  url_key TEXT NOT NULL, -- host and path, normalised, used to spot duplicates
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  pitch TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'other',
  stage TEXT NOT NULL DEFAULT 'live',
  tags TEXT NOT NULL DEFAULT '[]',
  built_with TEXT NOT NULL DEFAULT '[]',
  price_cents INTEGER CHECK (price_cents IS NULL OR price_cents > 0),
  price_period TEXT CHECK (price_period IN ('once', 'month', 'year')),
  logo_key TEXT,
  preview_key TEXT,

  -- Ownership
  verify_token TEXT NOT NULL,
  verified_at INTEGER,
  verify_method TEXT CHECK (verify_method IN ('meta', 'dns')),

  -- Launch. launch_at is set once the builder picks a day and cannot change
  -- after the app has launched, so nobody can relaunch to climb the feeds.
  launch_at INTEGER,
  launch_notified_at INTEGER,

  -- Latest live check, copied from live_checks so feeds stay cheap to read
  last_checked_at INTEGER,
  last_checked_on TEXT, -- South African date, YYYY-MM-DD
  last_status INTEGER,
  last_response_ms INTEGER,
  last_outcome TEXT CHECK (last_outcome IN ('up', 'guarded', 'down')),
  down_since INTEGER,
  hidden_at INTEGER, -- down for 14 days: out of the feeds until it is back

  removed_at INTEGER, -- taken down by an admin
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK ((price_cents IS NULL) = (price_period IS NULL))
);

CREATE INDEX apps_owner ON apps (owner_id);
CREATE INDEX apps_launch ON apps (launch_at) WHERE verified_at IS NOT NULL AND hidden_at IS NULL AND removed_at IS NULL;
CREATE INDEX apps_check_queue ON apps (last_checked_on) WHERE verified_at IS NOT NULL AND removed_at IS NULL;
CREATE INDEX apps_category ON apps (category);
-- Anyone may draft a URL, but only one person can prove they own it.
CREATE UNIQUE INDEX apps_one_verified_owner ON apps (url_key) WHERE verified_at IS NOT NULL;

CREATE TABLE app_screenshots (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL REFERENCES apps (id) ON DELETE CASCADE,
  image_key TEXT NOT NULL,
  position INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX app_screenshots_app ON app_screenshots (app_id, position);

-- One row per app per South African day.
CREATE TABLE live_checks (
  app_id TEXT NOT NULL REFERENCES apps (id) ON DELETE CASCADE,
  checked_on TEXT NOT NULL,
  checked_at INTEGER NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('up', 'guarded', 'down')),
  status INTEGER, -- NULL when there was no HTTP response at all
  response_ms INTEGER NOT NULL,
  PRIMARY KEY (app_id, checked_on)
) WITHOUT ROWID;

-- Email is queued here and sent by the cron, so sends survive errors, respect
-- the provider's daily limit and are never queued twice. A message is stored once
-- however many people get it. Ids are meaningful ("launch:<app id>"), which is
-- what makes queueing the same thing twice harmless.
CREATE TABLE email_messages (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('account', 'reply', 'launch', 'weekly', 'admin')),
  priority INTEGER NOT NULL, -- lower sends first
  subject TEXT NOT NULL,
  html TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE email_deliveries (
  message_id TEXT NOT NULL REFERENCES email_messages (id) ON DELETE CASCADE,
  recipient TEXT NOT NULL, -- a user id, or 'admin' for the addresses in ADMIN_EMAILS
  user_id TEXT REFERENCES users (id) ON DELETE CASCADE,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at INTEGER NOT NULL,
  sent_at INTEGER,
  PRIMARY KEY (message_id, recipient)
) WITHOUT ROWID;

CREATE INDEX email_deliveries_queue ON email_deliveries (created_at) WHERE sent_at IS NULL;
CREATE INDEX email_deliveries_sent ON email_deliveries (sent_at) WHERE sent_at IS NOT NULL;
CREATE INDEX email_deliveries_user ON email_deliveries (user_id);
