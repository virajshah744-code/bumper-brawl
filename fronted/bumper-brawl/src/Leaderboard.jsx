import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";   // server.py (needs CORS: the page is on another address)
                                                            // Render sets VITE_API_URL at build time; your computer uses localhost

function Leaderboard() {
  const [rows, setRows] = useState([]);                     // [{ name, games, wins, knockouts }, ...]
  const [status, setStatus] = useState("loading");          // "loading" | "ok" | "error"

  useEffect(() => {                                         // runs each time the menu appears
    async function loadLeaderboard() {
      try {
        const response = await fetch(API_URL + "/api/leaderboard");   // GET is fetch's default
        if (!response.ok) throw new Error("server said " + response.status);
        setRows(await response.json());                     // JSON text → array
        setStatus("ok");
      } catch {
        setStatus("error");                                 // server.py not running, or database error
      }
    }
    loadLeaderboard();
  }, []);                                                   // [] = once per menu visit

  return (
    <div className="leaderboard">
      <h2 className="leaderboard-title">Leaderboard</h2>

      {status === "loading" && <p className="leaderboard-note">Loading…</p>}
      {status === "error" && <p className="leaderboard-note">Can't reach server.py. Start it to see scores.</p>}
      {status === "ok" && rows.length === 0 && <p className="leaderboard-note">No matches yet. Go win one!</p>}

      {status === "ok" && rows.length > 0 && (
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>Wins</th>
              <th>Games</th>
              <th>KOs</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (                    // key = name: names are unique in the player table
              <tr key={row.name}>
                <td>{index + 1}</td>
                <td>{row.name}</td>
                <td>{row.wins}</td>
                <td>{row.games}</td>
                <td>{row.knockouts}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default Leaderboard;
