CREATE TABLE runs (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  total_ms INTEGER NOT NULL,
  hints INTEGER NOT NULL DEFAULT 0,
  errors INTEGER NOT NULL DEFAULT 0,
  room_times INTEGER[] NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX runs_total_ms_idx ON runs (total_ms);
