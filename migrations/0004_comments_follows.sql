CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL REFERENCES apps (id) ON DELETE CASCADE,
  -- Set to NULL when the author deletes their account. The text is blanked too.
  user_id TEXT REFERENCES users (id) ON DELETE SET NULL,
  parent_id TEXT REFERENCES comments (id) ON DELETE CASCADE, -- one level only
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE INDEX comments_app ON comments (app_id, created_at);
CREATE INDEX comments_user ON comments (user_id);
CREATE INDEX comments_parent ON comments (parent_id);

-- Replies cannot have replies. The app attaches a reply-to-a-reply to the
-- original comment; this keeps the rule true whatever the app does.
CREATE TRIGGER comments_one_level BEFORE INSERT ON comments
WHEN NEW.parent_id IS NOT NULL AND EXISTS (
  SELECT 1 FROM comments WHERE id = NEW.parent_id AND (parent_id IS NOT NULL OR app_id <> NEW.app_id)
)
BEGIN
  SELECT RAISE(ABORT, 'replies are one level deep');
END;

CREATE TABLE user_follows (
  follower_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  followed_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (follower_id, followed_id),
  CHECK (follower_id <> followed_id)
) WITHOUT ROWID;

CREATE INDEX user_follows_followed ON user_follows (followed_id);

CREATE TABLE app_follows (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  app_id TEXT NOT NULL REFERENCES apps (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, app_id)
) WITHOUT ROWID;

CREATE INDEX app_follows_app ON app_follows (app_id);
