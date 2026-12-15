import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import psycopg
from psycopg.errors import UniqueViolation
from db import get_connect


class Handler(BaseHTTPRequestHandler):

    # ---------- helpers ----------
    def send_cors_headers(self):
        # CORS: the browser only lets the React page (localhost:5173) read answers
        # from this server (localhost:8000) if these headers say it's allowed
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def send_json(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_cors_headers()
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length)
        try:
            return json.loads(raw)
        except ValueError:  # bad JSON or bad text encoding
            return None

    def run(self, action):
        # if the database fails, send an error instead of no answer at all
        try:
            action()
        except psycopg.Error as e:
            print("DATABASE ERROR:", e)
            self.send_json(500, {"error": "database error, look at the server terminal"})

    # ---------- OPTIONS ----------
    def do_OPTIONS(self):
        # before a POST with JSON, the browser first asks "may I?" (a "preflight");
        # answer yes with the CORS headers and no body
        self.send_response(204)
        self.send_cors_headers()
        self.end_headers()

    # ---------- GET ----------
    def do_GET(self):
        if self.path == "/":                   # opening the server's URL in a browser shows this
            self.send_json(200, {"status": "Bumper Brawl API is running"})
        elif self.path == "/api/players":
            self.run(self.list_players)
        elif self.path == "/api/leaderboard":
            self.run(self.leaderboard)
        else:
            self.send_json(404, {"error": "not found"})

    # ---------- POST ----------
    def do_POST(self):
        if self.path == "/api/players":
            self.run(self.create_player)
        elif self.path == "/api/matches":
            self.run(self.create_match)
        else:
            self.send_json(404, {"error": "not found"})
    # ---------- route functions ----------
    def list_players(self):
        
        with get_connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT id, name FROM player ORDER BY id;")
                rows = cur.fetchall()
        self.send_json(200, [{"id": r[0], "name": r[1]} for r in rows])

    def leaderboard(self):
        with get_connect() as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT p.name,
                           COUNT(s.id) AS games,
                           SUM(CASE WHEN s.won THEN 1 ELSE 0 END) AS wins,
                           SUM(s.knockouts) AS total_ko
                    FROM player p
                    JOIN score s ON s.player_id = p.id
                    GROUP BY p.id, p.name
                    ORDER BY wins DESC, total_ko DESC
                    LIMIT 10;
                """)
                rows = cur.fetchall()
        board = [{"name": r[0], "games": r[1], "wins": r[2], "knockouts": r[3]} for r in rows]
        self.send_json(200, board)

    def create_player(self):
        data = self.read_json()
        if not isinstance(data, dict):
            self.send_json(400, {"error": "send a JSON object"})
            return

        name = str(data.get("name", "")).strip()
        if not name:
            self.send_json(400, {"error": "name is required"})
            return
        if len(name) > 30:
            self.send_json(400, {"error": "name too long"})
            return

        try:
            with get_connect() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        "INSERT INTO player (name) VALUES (%s) RETURNING id, name;",
                        (name,),
                    )
                    row = cur.fetchone()
        except UniqueViolation:
            self.send_json(409, {"error": "name already taken"})
            return
        self.send_json(201, {"id": row[0], "name": row[1]})

    def create_match(self):
        data = self.read_json()
        if not isinstance(data, dict):
            self.send_json(400, {"error": "send a JSON object"})
            return

        results = data.get("results")
        if not isinstance(results, list) or len(results) < 2:
            self.send_json(400, {"error": "results must be a list of at least 2 players"})
            return

        seen = set()
        winners = 0
        for r in results:
            if not isinstance(r, dict):
                self.send_json(400, {"error": "each result must be a JSON object"})
                return
            pid = r.get("player_id")
            knockouts = r.get("knockouts")
            won = r.get("won")
            # type(...) is int, because isinstance(True, int) is True in Python
            if type(pid) is not int or type(knockouts) is not int or knockouts < 0:
                self.send_json(400, {"error": "player_id and knockouts must be whole numbers, knockouts >= 0"})
                return
            if not isinstance(won, bool):
                self.send_json(400, {"error": "won must be true or false"})
                return
            if pid in seen:
                self.send_json(400, {"error": f"player {pid} listed twice"})
                return
            seen.add(pid)
            if won:
                winners += 1
        if winners != 1:
            self.send_json(400, {"error": "exactly one winner required"})
            return

        with get_connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT id FROM player WHERE id = ANY(%s);", (list(seen),))
                found = {row[0] for row in cur.fetchall()}
                missing = seen - found
                if missing:
                    self.send_json(400, {"error": f"unknown players: {sorted(missing)}"})
                    return

                cur.execute("INSERT INTO match DEFAULT VALUES RETURNING id;")
                match_id = cur.fetchone()[0]

                for r in results:
                    cur.execute(
                        "INSERT INTO score (match_id, player_id, knockouts, won) VALUES (%s, %s, %s, %s);",
                        (match_id, r["player_id"], r["knockouts"], r["won"]),
                    )

        self.send_json(201, {"match_id": match_id, "players": len(results)})


def create_tables():
    # a new database (like the one on Render) starts empty, so make the tables if they're missing
    schema_path = os.path.join(os.path.dirname(__file__), "schema.sql")
    with open(schema_path) as file:
        schema = file.read()
    try:
        with get_connect() as conn:
            conn.execute(schema)
        print("Tables ready")
    except psycopg.Error as e:
        print("Could not create tables:", e)


if __name__ == "__main__":
    create_tables()
    port = int(os.environ.get("PORT", 8000))   # Render tells us which port to use; on your computer it's 8000
    server = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    print(f"Server running on http://localhost:{port}")
    print("Press Ctrl + C to stop")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Server stopped")
    finally:
        server.server_close()
