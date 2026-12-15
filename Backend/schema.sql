-- Bumper Brawl tables. server.py runs this file every time it starts.
-- "IF NOT EXISTS" = only create a table the first time (e.g. a new, empty database on Render).

CREATE TABLE IF NOT EXISTS player (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(50) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS match (
  id        SERIAL PRIMARY KEY,
  played_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS score (
  id        SERIAL PRIMARY KEY,
  match_id  INTEGER NOT NULL REFERENCES match(id),
  player_id INTEGER NOT NULL REFERENCES player(id),
  knockouts INTEGER NOT NULL DEFAULT 0 CHECK (knockouts >= 0),
  won       BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (match_id, player_id)
);
