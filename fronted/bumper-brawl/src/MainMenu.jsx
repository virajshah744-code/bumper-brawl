import Leaderboard from "./Leaderboard";

const IS_TOUCH = window.matchMedia("(hover: none) and (pointer: coarse)").matches;   // phone or tablet

function MainMenu({ name, onNameChange, onPlay }) {        // props: the typed name, how to change it, what Play does
  const canPlay = name.trim() !== "";                      // no empty names

  const handleSubmit = (event) => {                        // runs on the Play button AND on Enter in the box
    event.preventDefault();                                // a <form> reloads the page by default; stop that
    if (canPlay) onPlay();
  };

  return (
    <div className="menu">
      <form className="menu-card" onSubmit={handleSubmit}>
        <h1 className="menu-title">Bumper Brawl</h1>
        <p className="menu-subtitle">Push everyone off the arena. Last car on wins.</p>

        <label className="menu-label" htmlFor="player-name">Your name</label>
        <input
          id="player-name"
          className="menu-input"
          value={name}                                     // the box always shows App's name state
          onChange={(event) => onNameChange(event.target.value)}   // typing → tell App the new text
          maxLength={20}
          autoFocus={!IS_TOUCH}                            // cursor starts in the box (not on phones: the keyboard would pop up)
        />

        <button className="menu-button" type="submit" disabled={!canPlay}>
          Play
        </button>

        <p className="menu-help">
          {IS_TOUCH ? "Drive with the joystick, bottom-left" : "Drive with WASD or the arrow keys"}
        </p>
      </form>

      <Leaderboard />                                      {/* M8: top 10 from Postgres */}
    </div>
  );
}

export default MainMenu;                                    // same spelling and case as the function name
