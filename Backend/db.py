import os

import psycopg


def load_env_file():
    # On your computer, settings like the database password live in Backend/.env.
    # .env is in .gitignore, so the password never goes to GitHub.
    # On Render there is no .env file: Render sets DATABASE_URL for us.
    env_path = os.path.join(os.path.dirname(__file__), ".env")
    if not os.path.exists(env_path):
        return
    with open(env_path) as file:
        for line in file:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)            # split at the FIRST "=" only
                os.environ.setdefault(key.strip(), value.strip())


load_env_file()
DB_URL = os.environ.get("DATABASE_URL", "dbname=bumper_brawl user=postgres host=localhost port=5432")


def get_connect():
    return psycopg.connect(DB_URL, connect_timeout=60)


if __name__ == "__main__":
    conn = get_connect()
    print("connected")
    conn.close()
