import asyncio
import json
import math
import os                                      # read settings that Render gives us (PORT, API_URL)
import random                                  # random start spots.
import urllib.error                            # M8: talk to server.py over HTTP
import urllib.request
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

# ---------- SETTINGS ----------
TICKS_PER_SECOND = 30                          # how many times per second the game updates.
SPEED = 2                                      # distance per TICK (2 x 30 = 60 per second).
ARENA_RADIUS = 100
CAR_RADIUS = 10
PUSH_FORCE = 15
API_URL = os.environ.get("API_URL", "http://127.0.0.1:8000")
                                               # M8: server.py. On Render, API_URL is its https address.
                                               # 127.0.0.1, not localhost: on Windows "localhost" waits ~2 s trying IPv6 first
PORT = int(os.environ.get("PORT", 8765))       # Render tells us which port to use; on your computer it's 8765

room = {}                                      # connection -> {"name", "player_id", "x", "y", "dx", "dy", "alive", "knockouts"}
round_over = False                             # True during the 3-second pause after a win.


# ---------- SENDING ----------
async def broadcast(message):
    text = json.dumps(message)
    for connection in list(room):
        try:
            await connection.send(text)
        except ConnectionClosed:               # player just left; skip them instead of crashing the game loop
            pass


# ---------- TALKING TO server.py (M8) ----------
def call_api(method, path, data=None):         # one HTTP request to server.py -> (status code, JSON answer)
    body = json.dumps(data).encode() if data is not None else None
    request = urllib.request.Request(API_URL + path, data=body, method=method,
                                     headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=5) as response:
            status, raw = response.status, response.read()
    except urllib.error.HTTPError as error:    # server answered with 4xx/5xx (e.g. 409 name taken)
        status, raw = error.code, error.read()
    try:
        return status, json.loads(raw)
    except ValueError:
        return status, None


def get_player_id(name):                       # the player's id in the database; adds them if new
    status, answer = call_api("POST", "/api/players", {"name": name})
    if status == 201:                          # new player
        return answer["id"]
    if status == 409:                          # name already taken = they played before, find their id
        status, players = call_api("GET", "/api/players")
        for player in players or []:
            if player["name"] == name:
                return player["id"]
    print("No player id for", name, "->", status, answer)
    return None


def save_match(results):                       # results = [{"player_id", "knockouts", "won"}, ...]
    status, answer = call_api("POST", "/api/matches", {"results": results})
    if status == 201:
        print("Match saved:", answer)
    else:
        print("Match NOT saved:", status, answer)


async def in_background(function, *args):      # run a slow HTTP call in a thread, so the game doesn't freeze
    try:
        return await asyncio.to_thread(function, *args)
    except OSError as error:                   # server.py not running: the game still works, just no saving
        print("Can't reach server.py:", error)
        return None


async def send_state():
    players = list(room.values())
    await broadcast({"type": "state", "players": players})


# ---------- GAME LOGIC ----------
def random_start_spot():                       # NEW: a random point inside the arena, away from the edge.
    angle = random.uniform(0, 2 * math.pi)     # random direction (in radians, full circle = 2π).
    distance = random.uniform(0, ARENA_RADIUS / 2)
    x = math.cos(angle) * distance             # cos/sin turn a direction + distance into x, y.
    y = math.sin(angle) * distance
    return x, y                                # returns 2 values at once (a tuple).


async def check_out(player, pushed_by=None):   # pushed_by = the car that bumped them (None = drove off alone)
    distance_from_centre = math.hypot(player["x"], player["y"])
    if player["alive"] and distance_from_centre > ARENA_RADIUS:
        player["alive"] = False
        if pushed_by is not None:
            pushed_by["knockouts"] += 1        # M8: the pusher gets a knockout
        await broadcast({"type": "out", "name": player["name"],
                         "by": pushed_by["name"] if pushed_by else None})


async def check_bumps(mover):
    for other in room.values():
        if other is mover or not other["alive"]:
            continue
        difference_x = other["x"] - mover["x"]
        difference_y = other["y"] - mover["y"]
        distance = math.hypot(difference_x, difference_y)
        if 0 < distance < CAR_RADIUS * 2:
            direction_x = difference_x / distance
            direction_y = difference_y / distance
            other["x"] = other["x"] + direction_x * PUSH_FORCE
            other["y"] = other["y"] + direction_y * PUSH_FORCE
            await check_out(other, pushed_by=mover)


async def start_new_round():                   # NEW: everyone alive again at a new spot.
    global round_over                          # global = change the variable at the top, not a new local one.
    for player in room.values():
        player["x"], player["y"] = random_start_spot()
        player["dx"] = 0
        player["dy"] = 0
        player["alive"] = True
        player["knockouts"] = 0                # knockouts count per round
    round_over = False


async def check_winner():                      # NEW: is only 1 car left?
    global round_over
    alive_players = [player for player in room.values() if player["alive"]]
                                               # list of only the alive players (a "list comprehension").
    if len(room) >= 2 and len(alive_players) <= 1 and not round_over:
        round_over = True
        if len(alive_players) == 1:
            winner = alive_players[0]
            await broadcast({"type": "winner", "name": winner["name"]})
            results = [{"player_id": player["player_id"], "knockouts": player["knockouts"],
                        "won": player is winner}
                       for player in room.values() if player["player_id"] is not None]
            await in_background(save_match, results)   # M8: POST /api/matches -> Postgres
        await asyncio.sleep(3)                 # 3-second pause before the next round.
        await start_new_round()


# ---------- GAME LOOP ----------
async def game_loop():                         # NEW: the clock. Runs forever in the background.
    while True:
        for player in list(room.values()):
            if player["alive"] and not round_over:
                player["x"] = player["x"] + player["dx"] * SPEED   # keep moving in the held direction.
                player["y"] = player["y"] + player["dy"] * SPEED
                if player["dx"] != 0 or player["dy"] != 0:         # only moving cars can bump.
                    await check_bumps(player)
                await check_out(player)
        await send_state()                     # everyone gets the new positions every tick.
        asyncio.create_task(check_winner())    # check in the background, so the 3 s pause doesn't stop the loop.
        await asyncio.sleep(1 / TICKS_PER_SECOND)   # wait one tick (~33 ms).


# ---------- ONE PLAYER'S LIFE ----------
async def handle_player(connection):
    try:
        async for text in connection:
            message = json.loads(text)

            if message["type"] == "join":
                name = str(message["name"]).strip()
                player_id = await in_background(get_player_id, name)   # M8: id in the player table (None if server.py is off)
                x, y = random_start_spot()     # random spot, not everyone at 0, 0.
                room[connection] = {"name": name, "player_id": player_id, "x": x, "y": y,
                                    "dx": 0, "dy": 0, "alive": True, "knockouts": 0}

            elif message["type"] == "say":
                player = room.get(connection)
                if player is not None:
                    await broadcast({"type": "say", "name": player["name"], "text": message["text"]})

            elif message["type"] == "input":   # CHANGED (was "move"): only store the direction.
                player = room.get(connection)  # {"type": "input", "dx": 1, "dy": 0}
                if player is not None:
                    player["dx"] = message["dx"]
                    player["dy"] = message["dy"]
                                               # the game loop does the actual moving.
    finally:
        if connection in room:
            del room[connection]


# ---------- START ----------
async def main():
    async with serve(handle_player, "0.0.0.0", PORT):
        print(f"Game server on ws://localhost:{PORT}")
        asyncio.create_task(game_loop())       # NEW: start the clock in the background.
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())