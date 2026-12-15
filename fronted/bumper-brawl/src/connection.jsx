import { useRef, useEffect, useState, useCallback } from "react";

const GAME_SERVER_URL = import.meta.env.VITE_GAME_SERVER_URL || "ws://localhost:8765";   // game_server.py
                                                             // Render sets VITE_GAME_SERVER_URL at build time; your computer uses localhost

function useGameSocket(screen, name) {                       // custom hook: gets the current screen and the player's name
  const socketRef = useRef(null);                            // holds the socket; changing it does NOT re-render
  const [players, setPlayers] = useState([]);                // every car from the server; changing it DOES re-render
  const [message, setMessage] = useState("");                // "X is out!" / "X wins!" ("" = show nothing)
  const [connected, setConnected] = useState(false);         // true once game_server.py answers

  useEffect(() => {                                          // runs after render, whenever screen or name changes
    if (screen !== "game") return;                           // only connect on the game screen

    const socket = new WebSocket(GAME_SERVER_URL);           // open a connection that stays open (not fetch)
    socketRef.current = socket;                              // keep it so sendInput can use it later
    let messageTimer = null;                                 // the timer that hides the message

    const showMessage = (text) => {                          // show text on screen, hide it after 3 seconds
      setMessage(text);
      clearTimeout(messageTimer);                            // a new message restarts the 3 seconds
      messageTimer = setTimeout(() => setMessage(""), 3000);
    };

    socket.onopen = () => {                                  // runs once the connection is ready
      setConnected(true);
      socket.send(JSON.stringify({ type: "join", name: name }));   // object → JSON text, same protocol as game_server.py
    };

    socket.onclose = () => setConnected(false);              // game_server.py stopped (or was never started)

    socket.onmessage = (event) => {                          // runs every time the server sends something
      const data = JSON.parse(event.data);                   // JSON text → object

      if (data.type === "state") {                           // ~30 times a second, everyone's position
        setPlayers(data.players);
      } else if (data.type === "out") {                      // someone left the arena
        showMessage(data.by ? data.by + " knocked out " + data.name + "!" : data.name + " fell off!");
      } else if (data.type === "winner") {                   // one car left
        showMessage(data.name + " wins! Next round in 3…");
      }
    };

    return () => {                                           // cleanup: runs when screen changes or App disappears
      clearTimeout(messageTimer);                            // don't hide a message after we're gone
      socket.onopen = null;                                  // stop listening first, so this old socket
      socket.onclose = null;                                 // can't change state after we leave
      socket.onmessage = null;
      socket.close();                                        // close the connection so sockets don't pile up
      setPlayers([]);                                        // next game starts with a clean screen
      setMessage("");
      setConnected(false);
    };
  }, [screen, name]);                                        // dependency list: re-run when these change

  const sendInput = useCallback((dx, dy) => {                // PlayerCar calls this with the key direction
    const socket = socketRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {    // only send once the connection is ready
      socket.send(JSON.stringify({ type: "input", dx: dx, dy: dy }));
      return true;                                           // sent
    }
    return false;                                            // not connected yet, PlayerCar will try again
  }, []);                                                   // useCallback + [] = the SAME function every render

  return { players, message, connected, sendInput };         // App takes what it needs from this object
}

export default useGameSocket;
