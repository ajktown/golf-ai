CREATE TABLE shots (
  log_id TEXT NOT NULL,
  id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  played_at INTEGER NOT NULL,
  club TEXT NOT NULL,
  yards INTEGER NOT NULL CHECK (yards BETWEEN 0 AND 500),
  curve TEXT NOT NULL,
  fat INTEGER NOT NULL CHECK (fat IN (0, 1)),
  PRIMARY KEY (log_id, id)
);

CREATE INDEX shots_by_day ON shots (log_id, local_date, played_at, id);
