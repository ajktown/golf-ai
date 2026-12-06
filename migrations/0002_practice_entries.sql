-- Preserve earlier two-tap shots, including the distinction between a fat tag and no tag.
CREATE TABLE practice_entries (
  log_id TEXT NOT NULL,
  id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  played_at INTEGER NOT NULL,
  revision TEXT NOT NULL DEFAULT '',
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  PRIMARY KEY (log_id, id)
);
CREATE INDEX practice_entries_by_day ON practice_entries (log_id, local_date, played_at, id);

INSERT INTO practice_entries (log_id, id, local_date, played_at, payload)
SELECT log_id, id, local_date, played_at, json_object(
  'id', id, 'localDate', local_date, 'playedAt', played_at, 'club', club, 'yards', yards,
  'curve', curve, 'fat', json(CASE WHEN fat = 1 THEN 'true' ELSE 'false' END)
) FROM shots;
