-- The population distribution of each ranked playlist, as a sync collected it: one row per tier
-- and division with its player count. Collector version 1 syncs have none.
CREATE TABLE distribution (
  sync_id INTEGER NOT NULL REFERENCES sync(id) ON DELETE CASCADE,
  playlist_id INTEGER NOT NULL,
  tier_id INTEGER NOT NULL,
  division INTEGER NOT NULL,   -- 0-based, as division_id elsewhere
  players INTEGER NOT NULL CHECK (players >= 0),
  PRIMARY KEY (sync_id, playlist_id, tier_id, division)
);
