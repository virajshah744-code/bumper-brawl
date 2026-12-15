import { Canvas, useFrame, useThree } from "@react-three/fiber";   // useFrame = run code every frame
import { OrbitControls } from "@react-three/drei";        // mouse drag / one finger = rotate, scroll / pinch = zoom
import { useEffect, useRef } from "react";                // useRef = hold the light object
import { Vector3 } from "three";
import Car from "./car";                                   // Task 3: one round car
import PlayerCar from "./playercar";                       // Task 4: reads keys + joystick, sends input

const SCALE = 10;                                          // server units / 10 = screen units
const ARENA_RADIUS = 10;                                   // screen radius (server radius 100 / 10)
const ARENA_THICKNESS = 2;                                 // how thick the disk is
const CAMERA_START = new Vector3(0, 14, 18);               // above and behind
const CAMERA_DIRECTION = CAMERA_START.clone().normalize(); // same direction, length 1

const EDGE_POINTS = [];                                    // points around the top and bottom rim of the disk
for (let i = 0; i < 32; i++) {
  const angle = (i / 32) * Math.PI * 2;
  for (const y of [0, -ARENA_THICKNESS]) {
    EDGE_POINTS.push(new Vector3(Math.cos(angle) * ARENA_RADIUS, y, Math.sin(angle) * ARENA_RADIUS));
  }
}

function FitCamera() {                                     // any screen shape (tall phone, wide laptop):
  const camera = useThree((state) => state.camera);        // move the camera back until the whole arena is on screen
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);

  useEffect(() => {                                        // runs at the start and whenever the screen size changes
    camera.aspect = width / height;                        // make sure the camera knows the new screen shape
    camera.updateProjectionMatrix();

    const onScreen = new Vector3();                        // reused for every point
    let distance = 10;
    while (distance < 80) {                                // step back 0.5 at a time...
      camera.position.copy(CAMERA_DIRECTION).multiplyScalar(distance);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const allVisible = EDGE_POINTS.every((point) => {
        onScreen.copy(point).project(camera);              // 3D point → screen position, -1..1 = edge to edge
        return Math.abs(onScreen.x) < 0.92 && Math.abs(onScreen.y) < 0.85;   // with a small margin
      });
      if (allVisible) break;                               // ...until every edge point fits
      distance += 0.5;
    }
  }, [camera, width, height]);

  return null;                                             // draws nothing
}

function CameraLight() {
  const lightRef = useRef();                               // will point to the real directionalLight

  useFrame(({ camera }) => {                               // runs ~60 times a second; R3F gives the camera
    lightRef.current.position.copy(camera.position);       // light always sits where the camera is
  });

  return <directionalLight ref={lightRef} intensity={1} />;   // ref connects lightRef to this light
}

function Arena({ players, myName, sendInput, joystickRef }) {   // props from App
  return (
    <Canvas camera={{ position: CAMERA_START.toArray(), fov: 50 }}>   {/* camera above and behind */}
      <FitCamera />                                                {/* portrait phone → step back so the arena fits */}
      <color attach="background" args={["#1a1a2e"]} />            {/* dark background */}

      <ambientLight intensity={0.6} />                             {/* soft light everywhere */}
      <CameraLight />                                              {/* must be INSIDE Canvas because it uses useFrame */}

      <mesh position={[0, -ARENA_THICKNESS / 2, 0]}>               {/* disk; top surface at y = 0 */}
        <cylinderGeometry args={[ARENA_RADIUS, ARENA_RADIUS, ARENA_THICKNESS, 64]} />
        <meshStandardMaterial color="#7d7d7d" roughness={1} metalness={0} />   {/* matte grey */}
      </mesh>

      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>  {/* white edge line, laid flat */}
        <ringGeometry args={[ARENA_RADIUS - 0.3, ARENA_RADIUS, 64]} />
        <meshBasicMaterial color="white" />
      </mesh>

      {players
        .filter((player) => player.alive)                         // cars that fell off are not drawn
        .map((player, index) => (                                 // one <Car> per server player
          <Car
            key={player.name + "-" + index}                       // unique key; a car never "slides" into another player's spot
            x={player.x / SCALE}                                  // server x → screen x
            z={player.y / SCALE}                                  // server y → screen z (the floor is x–z in 3D)
            color={player.name === myName ? "#ffd166" : "#ef476f"}   // yellow = you, red = others
          />
        ))}

      <PlayerCar sendInput={sendInput} joystickRef={joystickRef} />   {/* draws nothing, just reads keys + joystick */}

      <OrbitControls
        target={[0, 0, 0]}                                         // rotate around the centre
        enablePan={false}                                          // no sliding the arena off screen (2-finger drag on phones)
        maxPolarAngle={Math.PI / 2.2}                              // can't go under the floor
        minDistance={8}
        maxDistance={80}                                           // far enough for portrait phones
      />
    </Canvas>
  );
}

export default Arena;