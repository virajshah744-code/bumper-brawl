-- =========================================
-- Bumper Brawl database
-- =========================================

-- 1. Create the database and connect to it
CREATE DATABASE bumper_brawl;


-- 2. Tables (parents first, then children)
CREATE TABLE player (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(50) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE match (
  id         SERIAL PRIMARY KEY,
  started_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE score (
  id        SERIAL PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES player(id) ON DELETE CASCADE,
  match_id  INTEGER NOT NULL REFERENCES match(id)  ON DELETE CASCADE,
  knockouts INTEGER DEFAULT 0,
  won       BOOLEAN DEFAULT FALSE
);

-- 3. Test data
INSERT INTO player (name) VALUES ('SAHEB'), ('RAVI');

INSERT INTO match DEFAULT VALUES;
INSERT INTO match DEFAULT VALUES;

INSERT INTO score (player_id, match_id, knockouts, won) VALUES
  (1, 1, 3, TRUE),
  (2, 1, 1, FALSE),
  (1, 2, 0, FALSE),
  (2, 2, 2, TRUE);

-- 4. Queries
-- All players
SELECT * FROM player;

-- Every score with the player's name
SELECT p.name, s.match_id, s.knockouts, s.won
FROM score s
JOIN player p ON p.id = s.player_id;

-- Leaderboard: top 10
SELECT p.name,
       SUM(s.knockouts)              AS total_ko,
       COUNT(*) FILTER (WHERE s.won) AS wins
FROM score s
JOIN player p ON p.id = s.player_id
GROUP BY p.id, p.name
ORDER BY wins DESC, total_ko DESC
LIMIT 10;