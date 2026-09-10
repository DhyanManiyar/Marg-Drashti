import { useEffect, useRef, useState } from "react";
import { CAMERAS, ROAD_EDGES, CAMERA_DENSITY, type Camera } from "../data/mock";

interface CityMapProps {
  selectedPlate?: string;
  trajectoryHops?: { cameraId: string }[];
  highlightCameraId?: string;
  onCameraClick?: (camera: Camera) => void;
  showDensity?: boolean;
  showLabels?: boolean;
  mode?: "live" | "trajectory" | "analytics";
}

const LABEL_OFFSETS: Record<string, [number, number]> = {
  "CAM-001": [-2, -14], "CAM-002": [0, -14], "CAM-003": [0, -14], "CAM-004": [0, -14], "CAM-005": [0, -14],
  "CAM-006": [-80, 4], "CAM-011": [-80, 4], "CAM-016": [-80, 4], "CAM-021": [-80, 4],
  "CAM-010": [10, 4], "CAM-015": [10, 4], "CAM-020": [10, 4],
};

function densityColor(density: number): string {
  if (density === 0) return "transparent";
  if (density < 30) return "rgba(34, 197, 94, 0.18)";
  if (density < 55) return "rgba(234, 179, 8, 0.20)";
  if (density < 75) return "rgba(249, 115, 22, 0.22)";
  return "rgba(220, 38, 38, 0.24)";
}

function densityStroke(density: number): string {
  if (density === 0) return "none";
  if (density < 30) return "rgba(34, 197, 94, 0.5)";
  if (density < 55) return "rgba(234, 179, 8, 0.55)";
  if (density < 75) return "rgba(249, 115, 22, 0.55)";
  return "rgba(220, 38, 38, 0.6)";
}

function statusColor(status: Camera["status"]): string {
  if (status === "active") return "#15803D";
  if (status === "offline") return "#DC2626";
  return "#B45309";
}

function statusFill(status: Camera["status"]): string {
  if (status === "active") return "#F0FDF4";
  if (status === "offline") return "#FEF2F2";
  return "#FFFBEB";
}

export default function CityMap({
  selectedPlate, trajectoryHops = [], highlightCameraId, onCameraClick,
  showDensity = false, showLabels = true, mode = "live"
}: CityMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [animProgress, setAnimProgress] = useState(0);
  const [hoveredCamera, setHoveredCamera] = useState<string | null>(null);

  // Animate trajectory path
  useEffect(() => {
    if (trajectoryHops.length < 2) return;
    setAnimProgress(0);
    let frame = 0;
    const total = 120;
    const id = setInterval(() => {
      frame++;
      setAnimProgress(frame / total);
      if (frame >= total) clearInterval(id);
    }, 16);
    return () => clearInterval(id);
  }, [selectedPlate, trajectoryHops.length]);

  const camMap = Object.fromEntries(CAMERAS.map(c => [c.id, c]));
  const trajectoryIds = new Set(trajectoryHops.map(h => h.cameraId));

  // Build trajectory path points
  const pathPoints = trajectoryHops.map(h => camMap[h.cameraId]).filter(Boolean);

  // Build path string
  const buildPath = (points: Camera[], progress: number) => {
    if (points.length < 2) return "";
    // Total segments
    const segs = points.length - 1;
    const totalLen = segs * 1; // normalized
    const drawn = progress * totalLen;
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < segs; i++) {
      if (i < drawn) {
        const segProgress = Math.min(1, drawn - i);
        const fromX = points[i].x;
        const fromY = points[i].y;
        const toX = points[i + 1].x;
        const toY = points[i + 1].y;
        const cx = fromX + (toX - fromX) * segProgress;
        const cy = fromY + (toY - fromY) * segProgress;
        d += ` L ${cx} ${cy}`;
      }
    }
    return d;
  };

  // Moving dot position
  const getDotPos = () => {
    if (pathPoints.length < 2 || animProgress === 0) return null;
    const segs = pathPoints.length - 1;
    const totalLen = segs;
    const pos = animProgress * totalLen;
    const segIdx = Math.min(Math.floor(pos), segs - 1);
    const segFrac = pos - segIdx;
    const from = pathPoints[segIdx];
    const to = pathPoints[segIdx + 1];
    return {
      x: from.x + (to.x - from.x) * segFrac,
      y: from.y + (to.y - from.y) * segFrac,
    };
  };

  const dotPos = getDotPos();

  // Road label positions (mid-points of horizontal row ranges)
  const roadLabels = [
    { x: 510, y: 88, label: "NH-48 / Cunningham Road" },
    { x: 510, y: 238, label: "Palace Road Corridor" },
    { x: 510, y: 388, label: "Bellary Road" },
    { x: 510, y: 548, label: "Tumkur Road" },
    { x: 510, y: 708, label: "Mysore / Kanakapura Road" },
    { x: 108, y: 430, label: "Cunningham–Racecourse Rd", rotate: -90 },
    { x: 308, y: 430, label: "MG Road–Tumkur Rd", rotate: -90 },
    { x: 908, y: 330, label: "Hosur Road", rotate: -90 },
  ];

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1020 840"
      style={{ width: "100%", height: "100%", display: "block", background: "#F8F9FB" }}
    >
      {/* Background grid */}
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#E8EAEF" strokeWidth="0.5" />
        </pattern>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#0C1829" floodOpacity="0.10" />
        </filter>
        <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
        <marker id="arrowBlue" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
          <path d="M0,0 L0,6 L6,3 z" fill="#2455E8" />
        </marker>
      </defs>

      <rect width="1020" height="840" fill="url(#grid)" />
      <rect width="1020" height="840" fill="rgba(248,249,251,0.4)" />

      {/* City blocks (background) */}
      {[
        [160, 130, 140, 100], [320, 130, 140, 100], [520, 130, 140, 100],
        [160, 280, 140, 100], [320, 280, 140, 100], [520, 280, 140, 100], [720, 280, 140, 100],
        [160, 440, 140, 100], [320, 440, 140, 100], [520, 440, 120, 100], [720, 440, 140, 100],
        [160, 600, 140, 100], [320, 600, 140, 100], [720, 600, 140, 100],
      ].map(([bx, by, bw, bh], i) => (
        <rect key={i} x={bx} y={by} width={bw} height={bh} fill="rgba(228,231,240,0.35)" rx="2" />
      ))}

      {/* Roads */}
      {ROAD_EDGES.map(([fromId, toId], i) => {
        const from = camMap[fromId];
        const to = camMap[toId];
        if (!from || !to) return null;
        const isTrajectory = trajectoryIds.has(fromId) && trajectoryIds.has(toId);
        return (
          <line
            key={i}
            x1={from.x} y1={from.y}
            x2={to.x} y2={to.y}
            stroke={isTrajectory && mode === "trajectory" ? "rgba(36,85,232,0.12)" : "#D4D8E4"}
            strokeWidth={isTrajectory && mode === "trajectory" ? 14 : 6}
            strokeLinecap="round"
          />
        );
      })}

      {/* Density overlays */}
      {showDensity && CAMERAS.map(cam => {
        const d = CAMERA_DENSITY[cam.id] ?? 0;
        if (d === 0) return null;
        return (
          <circle
            key={cam.id + "-density"}
            cx={cam.x} cy={cam.y}
            r={30 + d * 0.5}
            fill={densityColor(d)}
            stroke={densityStroke(d)}
            strokeWidth="1"
          />
        );
      })}

      {/* Trajectory path */}
      {mode === "trajectory" && pathPoints.length >= 2 && (
        <>
          <path
            d={buildPath(pathPoints, 1)}
            stroke="rgba(36,85,232,0.15)"
            strokeWidth={5}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={buildPath(pathPoints, animProgress)}
            stroke="#2455E8"
            strokeWidth={3}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="none"
          />
        </>
      )}

      {/* Road labels */}
      {showLabels && roadLabels.map((rl, i) => (
        <text
          key={i}
          x={rl.x} y={rl.y}
          textAnchor="middle"
          fontSize="9"
          fill="#9CA3AF"
          fontWeight="500"
          letterSpacing="0.03em"
          transform={rl.rotate ? `rotate(${rl.rotate}, ${rl.x}, ${rl.y})` : undefined}
          style={{ fontFamily: "var(--font-sans)", userSelect: "none" }}
        >
          {rl.label}
        </text>
      ))}

      {/* Camera nodes */}
      {CAMERAS.map(cam => {
        const isInTrajectory = trajectoryIds.has(cam.id);
        const isHighlighted = highlightCameraId === cam.id;
        const isHovered = hoveredCamera === cam.id;
        const density = CAMERA_DENSITY[cam.id] ?? 0;
        const hopIndex = trajectoryHops.findIndex(h => h.cameraId === cam.id);

        // In trajectory mode, dim cameras not in path
        const dimmed = mode === "trajectory" && trajectoryHops.length > 0 && !isInTrajectory;

        return (
          <g
            key={cam.id}
            transform={`translate(${cam.x}, ${cam.y})`}
            style={{ cursor: "pointer" }}
            onClick={() => onCameraClick?.(cam)}
            onMouseEnter={() => setHoveredCamera(cam.id)}
            onMouseLeave={() => setHoveredCamera(null)}
          >
            {/* Pulse for active trajectory nodes */}
            {isInTrajectory && mode === "trajectory" && (
              <circle cx={0} cy={0} r={18} fill="rgba(36,85,232,0.12)" />
            )}

            {/* Highlighted ring */}
            {(isHighlighted || isHovered) && (
              <circle cx={0} cy={0} r={16} fill="none" stroke="#2455E8" strokeWidth="1.5" strokeDasharray="3 2" />
            )}

            {/* Main camera dot */}
            <circle
              cx={0} cy={0} r={8}
              fill={isInTrajectory && mode === "trajectory" ? "#2455E8" : statusFill(cam.status)}
              stroke={isInTrajectory && mode === "trajectory" ? "#1a44c4" : statusColor(cam.status)}
              strokeWidth={1.5}
              opacity={dimmed ? 0.3 : 1}
              filter={isInTrajectory && mode === "trajectory" ? "url(#shadow)" : undefined}
            />

            {/* Status dot */}
            {mode !== "trajectory" && (
              <circle
                cx={5} cy={-5} r={3}
                fill={statusColor(cam.status)}
                stroke="#fff"
                strokeWidth={1}
                opacity={dimmed ? 0.3 : 1}
              />
            )}

            {/* Hop number badge */}
            {isInTrajectory && mode === "trajectory" && hopIndex >= 0 && (
              <text
                x={0} y={4}
                textAnchor="middle"
                fontSize="8"
                fill="#fff"
                fontWeight="700"
                style={{ fontFamily: "var(--font-mono)", userSelect: "none" }}
              >
                {hopIndex + 1}
              </text>
            )}

            {/* Density bar */}
            {showDensity && density > 0 && mode === "analytics" && (
              <>
                <rect x={-6} y={11} width={12} height={3} rx={1.5} fill="#E0E3EA" />
                <rect x={-6} y={11} width={12 * density / 100} height={3} rx={1.5} fill={density > 75 ? "#DC2626" : density > 50 ? "#F97316" : "#22C55E"} />
              </>
            )}

            {/* Camera label on hover */}
            {isHovered && (
              <g>
                <rect x={-50} y={-38} width={100} height={20} rx={4} fill="#0C1829" />
                <text x={0} y={-24} textAnchor="middle" fontSize="9" fill="#fff" style={{ fontFamily: "var(--font-sans)", userSelect: "none" }}>
                  {cam.name}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Animated moving dot on trajectory */}
      {mode === "trajectory" && dotPos && animProgress < 1 && (
        <g>
          <circle cx={dotPos.x} cy={dotPos.y} r={14} fill="rgba(36,85,232,0.15)" />
          <circle cx={dotPos.x} cy={dotPos.y} r={7} fill="#2455E8" stroke="#fff" strokeWidth={2} />
        </g>
      )}

      {/* Map scale indicator */}
      <g transform="translate(24, 810)">
        <line x1={0} y1={0} x2={80} y2={0} stroke="#9CA3AF" strokeWidth={1} />
        <line x1={0} y1={-4} x2={0} y2={4} stroke="#9CA3AF" strokeWidth={1} />
        <line x1={80} y1={-4} x2={80} y2={4} stroke="#9CA3AF" strokeWidth={1} />
        <text x={40} y={-6} textAnchor="middle" fontSize="8" fill="#9CA3AF" style={{ fontFamily: "var(--font-sans)" }}>
          ~2.4 km
        </text>
      </g>

      {/* Compass */}
      <g transform="translate(975, 48)">
        <circle cx={0} cy={0} r={14} fill="#fff" stroke="#E0E3EA" strokeWidth={1} />
        <text x={0} y={-3} textAnchor="middle" fontSize="8" fill="#0C1829" fontWeight="700" style={{ fontFamily: "var(--font-sans)" }}>N</text>
        <line x1={0} y1={-11} x2={0} y2={11} stroke="#D4D8E4" strokeWidth={1} />
        <line x1={-11} y1={0} x2={11} y2={0} stroke="#D4D8E4" strokeWidth={1} />
        <polygon points="0,-11 -3,-4 3,-4" fill="#2455E8" />
        <polygon points="0,11 -3,4 3,4" fill="#D4D8E4" />
      </g>

      {/* Legend */}
      <g transform="translate(24, 756)">
        <rect x={0} y={0} width={200} height={mode === "analytics" ? 46 : 36} rx={5} fill="rgba(255,255,255,0.92)" stroke="#E0E3EA" strokeWidth={1} />
        <circle cx={14} cy={12} r={5} fill="#F0FDF4" stroke="#15803D" strokeWidth={1.5} />
        <text x={24} y={16} fontSize="9" fill="#5C6880" style={{ fontFamily: "var(--font-sans)" }}>Active Camera</text>
        <circle cx={84} cy={12} r={5} fill="#FEF2F2" stroke="#DC2626" strokeWidth={1.5} />
        <text x={94} y={16} fontSize="9" fill="#5C6880" style={{ fontFamily: "var(--font-sans)" }}>Offline</text>
        <circle cx={134} cy={12} r={5} fill="#FFFBEB" stroke="#B45309" strokeWidth={1.5} />
        <text x={144} y={16} fontSize="9" fill="#5C6880" style={{ fontFamily: "var(--font-sans)" }}>Maintenance</text>
        {mode === "analytics" && (
          <>
            <rect x={8} y={24} width={10} height={10} rx={2} fill="rgba(220, 38, 38, 0.24)" stroke="rgba(220,38,38,0.5)" strokeWidth={1} />
            <text x={24} y={33} fontSize="9" fill="#5C6880" style={{ fontFamily: "var(--font-sans)" }}>High density</text>
            <rect x={68} y={24} width={10} height={10} rx={2} fill="rgba(34, 197, 94, 0.18)" stroke="rgba(34,197,94,0.5)" strokeWidth={1} />
            <text x={84} y={33} fontSize="9" fill="#5C6880" style={{ fontFamily: "var(--font-sans)" }}>Low density</text>
          </>
        )}
      </g>
    </svg>
  );
}
