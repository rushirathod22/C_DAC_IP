import React from "react";

export const Lighting: React.FC = () => {
  return (
    <>
      <ambientLight intensity={0.45} color="#cbd5e1" />
      <directionalLight
        position={[12, 18, 10]}
        intensity={1.15}
        color="#f8fafc"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-far={50}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
      />
      <pointLight position={[0, 4.5, 0]} intensity={1.8} distance={18} color="#14b8a6" />
      <pointLight position={[-8, 6, -8]} intensity={0.6} distance={24} color="#38bdf8" />
      <pointLight position={[8, 6, 8]} intensity={0.6} distance={24} color="#0ea5e9" />
    </>
  );
};
