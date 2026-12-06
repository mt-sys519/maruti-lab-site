-- How often each game is played and each photo tool is used, one row per item per day
-- (Japan time), so the top page can rank by the last seven days and compare with the
-- seven before. Only counts are kept: nothing about who played.
CREATE TABLE usage_daily (
  item TEXT NOT NULL,
  day TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (item, day)
);
CREATE INDEX usage_daily_day ON usage_daily (day);

-- Running totals: 'used' (every play and use, for the meter) and 'visitors' (the number
-- handed out on the entrance ticket, once per browser per day).
CREATE TABLE site_counters (
  name TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0
);
INSERT INTO site_counters (name, n) VALUES ('used', 0), ('visitors', 0);
