import React, { useState } from "react";
import { Hospital } from "../../../lib/api";
import { NodeLiveMetrics, SimulationStage } from "../../../store/useSimulationStore";
import { HospitalLabel } from "./HospitalLabel";
import { HospitalModel } from "./HospitalModel";
import { NodeStatusRing } from "./NodeStatusRing";

interface HospitalNodeProps {
  hospital: Hospital;
  position: [number, number, number];
  stage: SimulationStage;
  metrics?: NodeLiveMetrics;
  isSelected: boolean;
  onSelect: (id: number) => void;
  reducedMotion?: boolean;
}

export const HospitalNode: React.FC<HospitalNodeProps> = ({
  hospital,
  position,
  stage,
  metrics,
  isSelected,
  onSelect,
  reducedMotion,
}) => {
  const [hovered, setHovered] = useState(false);

  const effectiveStatus = !hospital.is_enabled
    ? "disconnected"
    : metrics?.status || (hospital.status === "training" ? "training" : "idle");

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(hospital.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "default";
      }}
    >
      <HospitalModel
        status={effectiveStatus}
        isUploading={stage === "uploading" && hospital.is_enabled}
        isSelected={isSelected}
        hovered={hovered}
        reducedMotion={reducedMotion}
      />
      <NodeStatusRing
        status={effectiveStatus}
        progress={metrics?.progress ?? hospital.training_progress}
        isSelected={isSelected}
      />
      <HospitalLabel
        hospitalName={hospital.hospital_name}
        nodeIdentifier={hospital.node_identifier}
        localSamples={hospital.local_samples}
        status={effectiveStatus}
        modelVersion={hospital.model_version}
      />
    </group>
  );
};
