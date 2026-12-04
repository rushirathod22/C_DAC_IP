import React, { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useSimulationStore } from "../../../store/useSimulationStore";
import { FederatedNetworkSVG } from "../../FederatedNetworkSVG";
import { AggregatorServer } from "../Aggregator/AggregatorServer";
import { DataParticles } from "../Animations/DataParticles";
import { ConnectionLines } from "../Animations/ConnectionLines";
import { HospitalNode } from "../Hospitals/HospitalNode";
import { CameraController } from "./CameraController";
import { Environment } from "./Environment";
import { Lighting } from "./Lighting";

function detectWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

class SceneErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean; errorMsg: string }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMsg: "" };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMsg: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col">
          <div className="px-3 py-1.5 bg-amber-500/15 text-amber-300 text-[11px] border-b border-amber-500/30">
            3D WebGL fallback active: {this.state.errorMsg}
          </div>
          <div className="flex-1">{this.props.fallback}</div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const NetworkScene: React.FC = () => {
  const {
    hospitals,
    experiment,
    stage,
    selectedHospitalId,
    setSelectedHospitalId,
    nodeMetrics,
    use2DFallback,
  } = useSimulationStore();

  const [webglAvailable] = useState(() => detectWebGL());
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const listener = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  const hospitalPositions = useMemo(() => {
    const radius = 6.8;
    return hospitals.map((h, idx) => {
      const angle = (idx / Math.max(hospitals.length, 1)) * Math.PI * 2 + Math.PI / 4;
      return {
        hospital: h,
        id: h.id,
        enabled: h.is_enabled,
        pos: [Math.cos(angle) * radius, 0, Math.sin(angle) * radius] as [number, number, number],
      };
    });
  }, [hospitals]);

  if (!webglAvailable || use2DFallback) {
    const svgPhase =
      stage === "distributing"
        ? "distributing"
        : stage === "local_training"
        ? "local_training"
        : stage === "uploading"
        ? "uploading"
        : stage === "aggregating"
        ? "aggregating"
        : "idle";
    return (
      <div className="w-full h-full flex items-center justify-center p-4 bg-[#080F1C]">
        <FederatedNetworkSVG
          hospitals={hospitals}
          phase={svgPhase}
          selectedId={selectedHospitalId}
          onSelectHospital={(h) => setSelectedHospitalId(h.id)}
          height={460}
        />
      </div>
    );
  }

  const currentVersion = experiment ? `v0.${experiment.current_round}.0` : "v0.1.0";

  return (
    <SceneErrorBoundary
      fallback={
        <div className="w-full h-full flex items-center justify-center p-4 bg-[#080F1C]">
          <FederatedNetworkSVG
            hospitals={hospitals}
            phase="idle"
            selectedId={selectedHospitalId}
            onSelectHospital={(h) => setSelectedHospitalId(h.id)}
            height={460}
          />
        </div>
      }
    >
      <Suspense
        fallback={
          <div className="w-full h-full flex items-center justify-center bg-[#080F1C] text-xs text-slate-400">
            Initializing 3D Federated Network Scene...
          </div>
        }
      >
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ position: [0, 9.5, 14.5], fov: 44 }}
          style={{ width: "100%", height: "100%", display: "block" }}
          onPointerMissed={() => setSelectedHospitalId(null)}
          className="w-full h-full"
        >
        <Environment reducedMotion={reducedMotion} />
        <Lighting />
        <CameraController reducedMotion={reducedMotion} />

        <AggregatorServer
          stage={stage}
          version={currentVersion}
          round={experiment?.current_round ?? 0}
          totalRounds={experiment?.total_rounds ?? 5}
          reducedMotion={reducedMotion}
        />

        <ConnectionLines hospitalPositions={hospitalPositions} stage={stage} />
        <DataParticles
          hospitalPositions={hospitalPositions}
          stage={stage}
          reducedMotion={reducedMotion}
        />

        {hospitalPositions.map(({ hospital, pos }) => (
          <HospitalNode
            key={hospital.id}
            hospital={hospital}
            position={pos}
            stage={stage}
            metrics={nodeMetrics[hospital.id]}
            isSelected={selectedHospitalId === hospital.id}
            onSelect={(id) => setSelectedHospitalId(id)}
            reducedMotion={reducedMotion}
          />
        ))}
      </Canvas>
    </Suspense>
    </SceneErrorBoundary>
  );
};
