-- Recent match results from the sessions response. One row per match: the playlist, the season
-- it counts in (the sync's current season) and the season match count after it. The first
-- sync that sees a match keeps it.
CREATE TABLE match_result (
  playlist_id INTEGER NOT NULL,
  season INTEGER NOT NULL,
  season_count INTEGER NOT NULL,
  result TEXT CHECK (result IN ('win','loss')),   -- null when the response gave no result
  rating_after INTEGER,
  played_at TEXT,                                  -- as the response gives it
  sync_id INTEGER NOT NULL REFERENCES sync(id) ON DELETE CASCADE,
  PRIMARY KEY (playlist_id, season, season_count)
);
