import { useRef } from "react";
import { useFrame } from "@react-three/fiber";

const CAR_RADIUS = 1;                                   // server CAR_RADIUS 10 / 10 = 1 on screen
const CAR_HEIGHT = 0.8;                                 // how tall the car is
const SMOOTHING = 25;                                   // higher = follows the server faster; lower = smoother but later

function Car({ x, z, color }) {                         // props: where the server says the car is + which colour
  const meshRef = useRef();                             // the mesh, so we can slide it every frame
  const placed = useRef(false);                         // has it been put at its first spot yet?

  useFrame((state, delta) => {                          // every frame (~60/s); the server only sends 30/s
    const mesh = meshRef.current;
    if (!placed.current) {                              // first frame: jump straight to the spot
      mesh.position.x = x;
      mesh.position.z = z;
      placed.current = true;
      return;
    }
    const amount = 1 - Math.exp(-SMOOTHING * delta);    // how much of the gap to close this frame (same feel at any fps)
    mesh.position.x += (x - mesh.position.x) * amount;  // slide part of the way to the server's position
    mesh.position.z += (z - mesh.position.z) * amount;
  });

  return (
    <mesh ref={meshRef} position-y={CAR_HEIGHT / 2}>   {/* only y here; x and z are set in useFrame, so React doesn't snap them back */}
      <cylinderGeometry args={[CAR_RADIUS, CAR_RADIUS, CAR_HEIGHT, 32]} />   {/* round bumper car, same size as the server's circle */}
      <meshStandardMaterial color={color} roughness={0.6} />                 {/* colour from the prop; a little shine */}
    </mesh>
  );
}

export default Car;                                     // capital C = React treats it as a component
