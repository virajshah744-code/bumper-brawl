import { useRef, useState } from "react";
import MainMenu from "./MainMenu";
import Arena from "./arena3d";
import Hud from "./Hud";
import GameMessage from "./GameMessage";
import Joystick from "./Joystick";
import useGameSocket from "./connection";

function App() {
  const [screen, setScreen] = useState("menu");             // "menu" or "game"
  const [name, setName] = useState(() => "Player" + Math.floor(Math.random() * 100));   // random default so 2 tabs differ
  const playerName = name.trim();                           // " Saheb " → "Saheb"
  const joystickRef = useRef({ x: 0, y: 0 });              // phone joystick → PlayerCar (a ref: changes 60x/s, no re-render)

  const { players, message, connected, sendInput } = useGameSocket(screen, playerName);   // App owns the socket
                                                            // hooks must stay ABOVE the "menu" return below

  if (screen === "menu") {                                  // App decides what to show
    return <MainMenu name={name} onNameChange={setName} onPlay={() => setScreen("game")} />;
  }

  return (
    <div className="game">                                  {/* relative box: Hud and GameMessage float on top */}
      <Arena players={players} myName={playerName} sendInput={sendInput} joystickRef={joystickRef} />
      <Hud myName={playerName} players={players} connected={connected} onLeave={() => setScreen("menu")} />
      <GameMessage text={message} />
      <Joystick inputRef={joystickRef} />                   {/* only visible on touch screens (see index.css) */}
    </div>
  );
}

export default App;
