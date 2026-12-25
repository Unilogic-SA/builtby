-- Proof can now also be a file for the whole site, and the tag became a link.
-- verify_method stays behind, unused: the old version of the site still reads
-- it for the few seconds between this migration and the deploy.
ALTER TABLE apps ADD COLUMN verified_by TEXT CHECK (verified_by IN ('link', 'file', 'dns'));
UPDATE apps SET verified_by = CASE verify_method WHEN 'meta' THEN 'link' ELSE verify_method END;

-- The picture shown when a page is shared. Drawn in its owner's browser.
ALTER TABLE apps ADD COLUMN card_key TEXT;
ALTER TABLE users ADD COLUMN card_key TEXT;
