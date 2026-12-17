CREATE TABLE sync (
  id INTEGER PRIMARY KEY,
  received_at TEXT NOT NULL,        -- server clock
  collected_at TEXT NOT NULL,       -- browser clock from the payload
  local_date TEXT NOT NULL,         -- received_at in the computer's time zone, YYYY-MM-DD
  collector_version INTEGER NOT NULL,
  via TEXT NOT NULL CHECK (via IN ('bookmarklet','file','demo','rebuild')),
  raw_dir TEXT,                     -- relative path under data/raw, null for demo
  season INTEGER                    -- profile.data.metadata.currentSeason
);
CREATE TABLE snapshot (             -- one row per playlist per sync, from the profile
  sync_id INTEGER NOT NULL REFERENCES sync(id) ON DELETE CASCADE,
  playlist_id INTEGER NOT NULL,
  season INTEGER,
  rating INTEGER, tier_id INTEGER, division_id INTEGER,
  matches_played INTEGER, win_streak INTEGER, percentile REAL, season_peak INTEGER,
  PRIMARY KEY (sync_id, playlist_id)
);
CREATE TABLE lifetime (             -- one row per sync, from the overview segment
  sync_id INTEGER PRIMARY KEY REFERENCES sync(id) ON DELETE CASCADE,
  wins INTEGER, goals INTEGER, mvps INTEGER, saves INTEGER, assists INTEGER,
  shots INTEGER, score REAL, reward_level INTEGER, reward_wins INTEGER
);
CREATE TABLE history_point (        -- Tracker's own daily history; upserted every sync
  playlist_id INTEGER NOT NULL, date TEXT NOT NULL,
  rating INTEGER NOT NULL, tier_id INTEGER, division_id INTEGER,
  PRIMARY KEY (playlist_id, date)
);
CREATE TABLE season_result (        -- season-end numbers; upserted
  season INTEGER NOT NULL, playlist_id INTEGER NOT NULL,
  rating INTEGER, tier_id INTEGER, division_id INTEGER,
  matches_played INTEGER, season_peak INTEGER,
  PRIMARY KEY (season, playlist_id)
);
CREATE TABLE all_time_peak (        -- from peak-rating segments; replaced every sync
  playlist_id INTEGER PRIMARY KEY, rating INTEGER, tier_id INTEGER,
  division_id INTEGER, season INTEGER
);
