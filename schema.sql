-- Run once against the D1 database bound as DB:
--   wrangler d1 execute <db-name> --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS scores (
  day TEXT NOT NULL,      -- UTC date, YYYY-MM-DD
  pid TEXT NOT NULL,      -- random per-browser id, one score per day
  name TEXT NOT NULL,
  ms INTEGER NOT NULL,    -- solve time in milliseconds
  created INTEGER NOT NULL,
  PRIMARY KEY (day, pid)
);
CREATE INDEX IF NOT EXISTS scores_day_ms ON scores (day, ms);
