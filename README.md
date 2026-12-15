# Bumper Brawl

A multiplayer bumper-car arena game. Push everyone off the disk; the last car on wins.
Every round is saved to Postgres and shown on the menu's leaderboard.

## How it fits together

| Folder / file | What it is |
|---|---|
| `fronted/bumper-brawl` | React + Three.js game page (Vite) |
| `Backend/game_server.py` | WebSocket game server: positions, bumps, knockouts, winner (port 8765) |
| `Backend/server.py` | HTTP API for the database: players, matches, leaderboard (port 8000) |
| `Backend/schema.sql` | The tables; `server.py` creates them on start |
| `render.yaml` | Render Blueprint that deploys all of the above |

## Run it on your computer

1. Postgres running, with a `bumper_brawl` database.
2. `Backend/.env` (not in git):
   ```
   DATABASE_URL=dbname=bumper_brawl user=postgres password=YOUR_PASSWORD host=localhost port=5432
   ```
3. Backend, two terminals:
   ```
   cd Backend
   pip install -r requirements.txt
   python server.py
   python game_server.py
   ```
4. Frontend:
   ```
   cd fronted/bumper-brawl
   npm install
   npm run dev
   ```
5. Open http://localhost:5173 in two tabs with different names.

Controls: WASD or the arrow keys.
