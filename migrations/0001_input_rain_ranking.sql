-- INPUT RAIN's rankings: one best record per player for each board
-- (genre x difficulty x input mode), and the runs handed out at the start of a game.
CREATE TABLE input_rain_scores (
  board TEXT NOT NULL,
  client_id TEXT NOT NULL,
  name TEXT NOT NULL,
  score INTEGER NOT NULL,
  speed INTEGER NOT NULL,
  accuracy REAL NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (board, client_id)
);
CREATE INDEX input_rain_scores_board_score ON input_rain_scores (board, score DESC, updated_at ASC);

CREATE TABLE input_rain_runs (
  token TEXT PRIMARY KEY,
  board TEXT NOT NULL,
  client_id TEXT NOT NULL,
  started_at INTEGER NOT NULL
);
CREATE INDEX input_rain_runs_started_at ON input_rain_runs (started_at);
