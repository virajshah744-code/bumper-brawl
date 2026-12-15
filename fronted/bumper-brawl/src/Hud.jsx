function Hud({ myName, players, connected, onLeave }) {    // the box in the top-left corner during a game
  return (
    <div className="hud">
      <div className="hud-header">
        <span className="hud-title">Bumper Brawl</span>
        <button className="hud-leave" onClick={onLeave}>Leave</button>   {/* back to the menu */}
      </div>

      {!connected && <p className="hud-note">Connecting… is game_server.py running?</p>}
      {connected && players.length < 2 && <p className="hud-note">Waiting for another player…</p>}

      <ul className="hud-players">
        {players.map((player, index) => (
          <li key={index} className={player.alive ? "" : "hud-out"}>     {/* out = faded + crossed out */}
            <span className={player.name === myName ? "hud-dot hud-dot-me" : "hud-dot"} />   {/* same colour as the car */}
            <span className="hud-name">
              {player.name}
              {player.name === myName ? " (you)" : ""}
            </span>
            <span className="hud-ko">{player.knockouts ?? 0} KO</span>   {/* ?? 0 = show 0 if missing */}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default Hud;
