import { useEffect, useRef, useState } from "react";

const RADIUS = 50;                                          // how far (px) the knob can move from the centre

function Joystick({ inputRef }) {                           // on-screen stick for phones; CSS hides it on computers
  const baseRef = useRef(null);                             // the big circle, to measure where its centre is
  const pointerId = useRef(null);                           // which finger is on the stick (phones have many)
  const [knob, setKnob] = useState({ x: 0, y: 0 });         // knob offset in px, only for drawing

  const moveTo = (event) => {                               // finger at (clientX, clientY) → knob position + direction
    const rect = baseRef.current.getBoundingClientRect();
    let x = event.clientX - (rect.left + rect.width / 2);   // px from the centre
    let y = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(x, y);
    if (distance > RADIUS) {                                // keep the knob inside the circle
      x = (x / distance) * RADIUS;
      y = (y / distance) * RADIUS;
    }
    setKnob({ x: x, y: y });
    inputRef.current = { x: x / RADIUS, y: -y / RADIUS };   // -1..1 each; screen y goes DOWN, but "forward" is UP
  };

  const release = () => {                                   // finger lifted → knob back to the middle, car stops
    pointerId.current = null;
    setKnob({ x: 0, y: 0 });
    inputRef.current = { x: 0, y: 0 };
  };

  const handleDown = (event) => {
    pointerId.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId); // keep getting moves even if the finger slides off the circle
    moveTo(event);
  };
  const handleMove = (event) => {
    if (event.pointerId === pointerId.current) moveTo(event);   // ignore other fingers
  };
  const handleUp = (event) => {
    if (event.pointerId === pointerId.current) release();
  };

  useEffect(() => {                                         // leaving the game with a finger still down:
    return () => { inputRef.current = { x: 0, y: 0 }; };    // don't let the car keep driving next game
  }, [inputRef]);

  return (
    <div
      ref={baseRef}
      className="joystick"
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}                            // e.g. a phone call or notification interrupts the touch
    >
      <div className="joystick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}

export default Joystick;
