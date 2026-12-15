import { Canvas, useFrame } from "@react-three/fiber";   // useFrame = run code every frame
import { OrbitControls } from "@react-three/drei";        // mouse drag = rotate, scroll = zoom
import { useRef } from "react";                           // useRef = hold the light object
import Car from "./car";                                   // Task 3: one round car
import PlayerCar from "./playercar";                       // Task 4: reads the keyboard, sends input

const SCALE = 10;                                          // server units / 10 = screen units
const ARENA_RADIUS = 10;                                   // screen radius (server radius 100 / 10)
const ARENA_THICKNESS = 2;                                 // how thick the disk is

function CameraLight() {
  const lightRef = useRef();                               // will point to the real directionalLight

  useFrame(({ camera }) => {                               // runs ~60 times a second; R3F gives the camera
    lightRef.current.position.copy(camera.position);       // light always sits where the camera is
  });

  return <directionalLight ref={lightRef} intensity={1} />;   // ref connects lightRef to this light
}

function Arena({ players, myName, sendInput }) {           // props from App
  return (
    <Canvas camera={{ position: [0, 14, 18], fov: 50 }}>          {/* camera above and behind */}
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

      <PlayerCar sendInput={sendInput} />                          {/* draws nothing, just listens to keys */}

      <OrbitControls target={[0, 0, 0]} />                         {/* rotate around the centre */}
    </Canvas>
  );
}

export default Arena;