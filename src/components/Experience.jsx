import { Environment, OrbitControls, useTexture } from "@react-three/drei";
// import { Professor } from "./Professor";
import { Professor } from "./Target";
// import { Mada } from "./Mada";
import { useThree } from "@react-three/fiber";

export const Experience = () => {

  const texture = useTexture("textures/classroom.png");
  const viewport = useThree((state) => state.viewport)

  return (
    <>
      <OrbitControls />
      {/* <Mada position={[0, -3, 5]} scale={2} /> */}
      <Professor position={[0, -3, 5]} scale={2} />
      <Environment preset="sunset" />
      <mesh>
        <planeGeometry args={[viewport.width, viewport.height]} />
        <meshBasicMaterial map={texture} />
      </mesh>
    </>
  );
};
