-- What each sync brought, so a thin or partly failed one can be told from a good one.
ALTER TABLE sync ADD COLUMN playlists INTEGER;       -- snapshots stored
ALTER TABLE sync ADD COLUMN rated INTEGER;           -- snapshots with a rating
ALTER TABLE sync ADD COLUMN history_points INTEGER;  -- points in the history response; null when not known
ALTER TABLE sync ADD COLUMN seasons INTEGER;         -- past-season responses stored; null when not known
ALTER TABLE sync ADD COLUMN has_lifetime INTEGER;    -- 1 when lifetime totals came back
ALTER TABLE sync ADD COLUMN failed TEXT NOT NULL DEFAULT '[]'; -- JSON array: 'history', 'sessions', 'season 38'
UPDATE sync SET
  playlists = (SELECT count(*) FROM snapshot s WHERE s.sync_id = sync.id),
  rated = (SELECT count(s.rating) FROM snapshot s WHERE s.sync_id = sync.id),
  has_lifetime = EXISTS (SELECT 1 FROM lifetime l WHERE l.sync_id = sync.id);
