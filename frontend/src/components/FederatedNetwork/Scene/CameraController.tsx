import React, { useRef } from "react";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

export const CameraController: React.FC<{ reducedMotion?: boolean }> = ({ reducedMotion }) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping={!reducedMotion}
      dampingFactor={0.06}
      maxPolarAngle={Math.PI / 2.2}
      minPolarAngle={Math.PI / 6}
      minDistance={9}
      maxDistance={26}
      autoRotate={false}
      target={[0, 0.8, 0]}
    />
  );
};
