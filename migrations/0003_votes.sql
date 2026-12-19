CREATE TABLE votes (
  app_id TEXT NOT NULL REFERENCES apps (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  -- When this vote starts to count: straight away for established accounts,
  -- or the moment the voter's account turns three days old. A tally is then
  -- just "how many votes have counts_from in the past".
  counts_from INTEGER NOT NULL,
  PRIMARY KEY (app_id, user_id) -- one upvote per person per app
) WITHOUT ROWID;

CREATE INDEX votes_tally ON votes (app_id, counts_from);
CREATE INDEX votes_user ON votes (user_id);

-- Top three of each Monday-to-Sunday week.
CREATE TABLE awards (
  week_start TEXT NOT NULL, -- Monday, YYYY-MM-DD, South African time
  place INTEGER NOT NULL CHECK (place IN (1, 2, 3)),
  app_id TEXT NOT NULL REFERENCES apps (id) ON DELETE CASCADE,
  votes INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (week_start, place),
  UNIQUE (week_start, app_id)
) WITHOUT ROWID;

CREATE INDEX awards_app ON awards (app_id);

CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT REFERENCES users (id) ON DELETE SET NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('app', 'user', 'comment', 'update', 'company')),
  target_id TEXT NOT NULL,
  target_path TEXT NOT NULL, -- where an admin can see it
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  resolved_at INTEGER,
  UNIQUE (reporter_id, target_type, target_id)
);

CREATE INDEX reports_open ON reports (created_at) WHERE resolved_at IS NULL;

CREATE TABLE admin_alerts (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  app_id TEXT REFERENCES apps (id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  dedupe_key TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
);
