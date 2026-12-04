import React from "react";
import { motion } from "framer-motion";
import { Hospital } from "../lib/api";

interface Props {
  hospitals: Hospital[];
  phase?: "idle" | "distributing" | "local_training" | "uploading" | "aggregating";
  onSelectHospital?: (h: Hospital) => void;
  selectedId?: number | null;
  height?: number;
}

const statusColor: Record<string, { stroke: string; fill: string; badge: string }> = {
  active: { stroke: "#14B8A6", fill: "#14B8A6", badge: "Active" },
  training: { stroke: "#38BDF8", fill: "#38BDF8", badge: "Training" },
  offline: { stroke: "#64748B", fill: "#64748B", badge: "Offline" },
  failed: { stroke: "#F43F5E", fill: "#F43F5E", badge: "Failed" },
};

export const FederatedNetworkSVG: React.FC<Props> = ({
  hospitals,
  phase = "idle",
  onSelectHospital,
  selectedId,
  height = 360,
}) => {
  const cx = 320;
  const cy = 180;
  const radiusX = 210;
  const radiusY = 125;

  const isAnimating = phase !== "idle";

  return (
    <div className="relative w-full overflow-hidden rounded-xl bg-[#0B1220]/70 border border-slate-800/80">
      <svg viewBox="0 0 640 360" style={{ height }} className="w-full">
        <defs>
          <radialGradient id="serverGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#14B8A6" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle grid */}
        <circle cx={cx} cy={cy} r={145} fill="none" stroke="#1E293B" strokeDasharray="4 4" />
        <circle cx={cx} cy={cy} r={85} fill="none" stroke="#1E293B" strokeDasharray="3 3" />
        <circle cx={cx} cy={cy} r={75} fill="url(#serverGlow)" />

        {/* Connections */}
        {hospitals.map((h, idx) => {
          const angle = (idx / Math.max(hospitals.length, 1)) * Math.PI * 2 - Math.PI / 4;
          const nx = cx + Math.cos(angle) * radiusX;
          const ny = cy + Math.sin(angle) * radiusY;
          const colors = statusColor[h.status] || statusColor.active;
          const activeLine = h.is_enabled && h.status !== "offline";

          return (
            <g key={`link-${h.id}`}>
              <line
                x1={cx}
                y1={cy}
                x2={nx}
                y2={ny}
                stroke={activeLine ? colors.stroke : "#334155"}
                strokeOpacity={activeLine ? 0.45 : 0.25}
                strokeWidth={selectedId === h.id ? 2.5 : 1.5}
                strokeDasharray={activeLine ? "6 4" : "2 4"}
              />

              {/* Animated packet from server -> hospital or hospital -> server */}
              {isAnimating && activeLine && (
                <motion.circle
                  r={4.5}
                  fill={phase === "distributing" ? "#38BDF8" : "#14B8A6"}
                  initial={{
                    cx: phase === "distributing" ? cx : nx,
                    cy: phase === "distributing" ? cy : ny,
                    opacity: 0.9,
                  }}
                  animate={{
                    cx: phase === "distributing" ? nx : cx,
                    cy: phase === "distributing" ? ny : cy,
                    opacity: [0.2, 1, 0.2],
                  }}
                  transition={{
                    duration: 1.4,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: idx * 0.15,
                  }}
                />
              )}
            </g>
          );
        })}

        {/* Central Aggregation Server */}
        <g transform={`translate(${cx}, ${cy})`}>
          <rect
            x={-58}
            y={-32}
            width={116}
            height={64}
            rx={14}
            fill="#142235"
            stroke="#14B8A6"
            strokeWidth={2}
          />
          <text
            x={0}
            y={-5}
            textAnchor="middle"
            className="fill-teal-300 text-[11px] font-semibold"
          >
            FedAvg Aggregator
          </text>
          <text x={0} y={13} textAnchor="middle" className="fill-slate-400 text-[10px]">
            {phase === "idle" ? "Central Coordinator" : phase.replace("_", " ").toUpperCase()}
          </text>
        </g>

        {/* Hospital Nodes */}
        {hospitals.map((h, idx) => {
          const angle = (idx / Math.max(hospitals.length, 1)) * Math.PI * 2 - Math.PI / 4;
          const nx = cx + Math.cos(angle) * radiusX;
          const ny = cy + Math.sin(angle) * radiusY;
          const colors = statusColor[h.status] || statusColor.active;
          const isSelected = selectedId === h.id;

          return (
            <g
              key={h.id}
              transform={`translate(${nx}, ${ny})`}
              onClick={() => onSelectHospital?.(h)}
              className={onSelectHospital ? "cursor-pointer" : ""}
            >
              <rect
                x={-68}
                y={-28}
                width={136}
                height={56}
                rx={12}
                fill="#142235"
                stroke={isSelected ? "#38BDF8" : colors.stroke}
                strokeWidth={isSelected ? 2.5 : 1.5}
              />
              <circle cx={-50} cy={-8} r={4.5} fill={colors.fill} />
              <text x={-40} y={-4} className="fill-white text-[11px] font-semibold">
                {h.hospital_name.slice(0, 16)}
              </text>
              <text x={-50} y={13} className="fill-slate-400 text-[10px]">
                {h.local_samples.toLocaleString()} samples · {h.model_version}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
