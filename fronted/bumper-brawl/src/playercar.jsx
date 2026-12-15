import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";

const RESEND_SECONDS = 0.25;                                // while moving, repeat the direction 4x a second (server forgets it on a new round)

function PlayerCar({ sendInput, joystickRef }) {            // reads keyboard + phone joystick, sends a direction; the server moves the car
  const keysHeld = useRef({});                              // e.g. { w: true, arrowleft: true }
  const lastSent = useRef({ dx: 0, dy: 0, time: 0 });       // what we sent last and when
  const camera = useThree((state) => state.camera);         // the camera, so W can mean "away from the camera"
  const look = useRef(new Vector3());                       // reused every frame (no new object 60 times a second)

  useEffect(() => {                                         // runs once when PlayerCar appears
    const handleKeyDown = (event) => { keysHeld.current[event.key.toLowerCase()] = true; };   // "W" (Caps Lock) = "w"
    const handleKeyUp = (event) => { keysHeld.current[event.key.toLowerCase()] = false; };

    const releaseAll = () => {                              // tab switched / window lost focus: the keyup never comes,
      keysHeld.current = {};                                // so let go of every key ourselves
      joystickRef.current = { x: 0, y: 0 };                 // and the joystick
      if (sendInput(0, 0)) lastSent.current = { dx: 0, dy: 0, time: 0 };   // stop the car right now
    };

    window.addEventListener("keydown", handleKeyDown);      // listen on the whole page
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", releaseAll);            // blur = this window/tab is no longer the active one

    return () => {                                          // cleanup: runs when PlayerCar disappears
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", releaseAll);
    };
  }, [sendInput, joystickRef]);                             // neither ever changes, so this runs once

  useFrame((state) => {                                     // every frame: work out the direction, send it if needed
    const keys = keysHeld.current;
    let forwardAmount = 0;                                  // +1 = W, -1 = S
    let rightAmount = 0;                                    // +1 = D, -1 = A
    if (keys["w"] || keys["arrowup"]) forwardAmount += 1;
    if (keys["s"] || keys["arrowdown"]) forwardAmount -= 1;
    if (keys["d"] || keys["arrowright"]) rightAmount += 1;
    if (keys["a"] || keys["arrowleft"]) rightAmount -= 1;
    const stick = joystickRef.current;                      // phone joystick: x = right, y = forward, each -1..1
    forwardAmount += stick.y;
    rightAmount += stick.x;

    camera.getWorldDirection(look.current);                 // where the camera points, in 3D
    let forwardX = look.current.x;                          // keep only the floor part (x and z), drop up/down (y)
    let forwardZ = look.current.z;
    const floorLength = Math.hypot(forwardX, forwardZ);
    if (floorLength < 0.001) { forwardX = 0; forwardZ = -1; }        // looking straight down: "up" = -z
    else { forwardX /= floorLength; forwardZ /= floorLength; }      // length 1
    const rightX = -forwardZ;                               // turn "forward" 90° on the floor = "screen right"
    const rightZ = forwardX;

    let dx = forwardX * forwardAmount + rightX * rightAmount;
    let dz = forwardZ * forwardAmount + rightZ * rightAmount;
    const size = Math.hypot(dx, dz);
    if (size > 1) { dx /= size; dz /= size; }               // never faster than full speed (diagonal keys = same as straight)
                                                            // a small joystick push stays < 1 = drive slowly
    dx = Math.round(dx * 10) / 10;                          // 1 decimal is plenty, and stops tiny finger
    dz = Math.round(dz * 10) / 10;                          // wobbles from sending a message every frame

    const now = state.clock.elapsedTime;
    const last = lastSent.current;
    const changed = dx !== last.dx || dz !== last.dy;
    const moving = dx !== 0 || dz !== 0;
    if (changed || (moving && now - last.time > RESEND_SECONDS)) {
      if (sendInput(dx, dz)) {                              // server's y = screen's z
        lastSent.current = { dx: dx, dy: dz, time: now };   // only remember it if it really went out
      }
    }
  });

  return null;                                              // draws nothing: Arena draws every car from the server
}

export default PlayerCar;
