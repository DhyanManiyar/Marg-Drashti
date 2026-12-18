import { useEffect, useRef, useCallback } from "react";
import { MapContainer, TileLayer, CircleMarker, Polyline, Popup, useMap, Polygon } from "react-leaflet";
import L from "leaflet";
import { CAMERAS, CAMERA_DENSITY, type Camera, type AhmedabadArea } from "../data/mock";

const AHM_CENTER: [number, number] = [23.0225, 72.5695];

export type HeatmapMode = "off" | "congestion" | "speed" | "blacklist" | "density";

interface LeafletMapProps {
  visits?: import("../services/trajectoryApi").Visit[];
  selectedVisit?: string;
  selectVisit?: (id:string)=>void;
  mode?: "live" | "trajectory" | "analytics";
  trajectoryHops?: { cameraId: string; timestamp?: string; confidence?: number; speed?: number }[];
  highlightCameraId?: string;
  onCameraClick?: (camera: Camera) => void;
  showDensity?: boolean;
  heatmapMode?: HeatmapMode;
  selectedPlate?: string;
  vehicleInfo?: { make: string; color: string; blacklisted: boolean } | null;
  selectedArea?: AhmedabadArea | null;
  showHeatmap?: boolean;
}

// Realistic Ahmedabad road corridor heat points (strictly along highways and arterial roads, zero water intersection)
const HEAT_POINTS: Record<Exclude<HeatmapMode, "off">, { lat: number; lng: number; v: number }[]> = {
  congestion: [
    { lat: 23.0395, lng: 72.5068, v: 0.98 }, // SG Highway North / Thaltej
    { lat: 23.0302, lng: 72.5072, v: 0.94 }, // ISKCON Circle / SG Highway
    { lat: 23.0182, lng: 72.5050, v: 0.91 }, // Sarkhej-Gandhinagar South
    { lat: 23.0335, lng: 72.5585, v: 0.89 }, // Swastik Cross Roads / CG Road
    { lat: 23.0255, lng: 72.5585, v: 0.86 }, // CG Road / Law Garden
    { lat: 23.0425, lng: 72.5695, v: 0.84 }, // Income Tax Circle / Ashram Road
    { lat: 23.0225, lng: 72.5695, v: 0.82 }, // Town Hall / Ashram Road West Bank
    { lat: 23.0128, lng: 72.5620, v: 0.79 }, // Paldi Circle / Ashram Road South
    { lat: 23.0482, lng: 72.5387, v: 0.92 }, // Helmet Cross Roads / Drive-In Rd
    { lat: 23.0355, lng: 72.5290, v: 0.85 }, // Vastrapur Lake Circle
    { lat: 23.0222, lng: 72.5182, v: 0.88 }, // Satellite / Shivranjani
    { lat: 23.0154, lng: 72.5063, v: 0.77 }, // Prahlad Nagar Junction
    { lat: 23.0600, lng: 72.6296, v: 0.82 }, // Naroda Patiya Circle
    { lat: 22.9991, lng: 72.6038, v: 0.86 }, // Maninagar Char Rasta
    { lat: 23.0929, lng: 72.5867, v: 0.75 }, // New CG Road / Chandkheda
    { lat: 23.0660, lng: 72.5329, v: 0.70 }, // Sola Bhagwat
    { lat: 23.0750, lng: 72.5120, v: 0.65 }, // Science City Road
    { lat: 23.0273, lng: 72.6015, v: 0.78 }, // Kalupur Railway Station
    { lat: 23.0228, lng: 72.6234, v: 0.72 }, // Gomtipur Main Road
    { lat: 22.9693, lng: 72.5920, v: 0.68 }, // Narol Circle
  ],
  speed: [
    { lat: 23.0395, lng: 72.5068, v: 0.95 }, // SG Highway Speed Corridor
    { lat: 23.0302, lng: 72.5072, v: 0.88 }, // ISKCON
    { lat: 23.0182, lng: 72.5050, v: 0.85 }, // SG Highway South
    { lat: 23.0600, lng: 72.6296, v: 0.78 }, // Naroda Road
    { lat: 23.0154, lng: 72.5063, v: 0.72 }, // Prahlad Nagar Expressway Flyover
    { lat: 23.0929, lng: 72.5867, v: 0.68 }, // Chandkheda Bypass
    { lat: 23.0482, lng: 72.5387, v: 0.74 }, // Drive-In 132ft Ring Road
    { lat: 23.1177, lng: 72.5678, v: 0.82 }, // SH-41 Highway
  ],
  blacklist: [
    { lat: 23.0302, lng: 72.5072, v: 0.92 }, // ISKCON Circle
    { lat: 22.9991, lng: 72.6038, v: 0.88 }, // Maninagar
    { lat: 23.0600, lng: 72.6296, v: 0.80 }, // Naroda
    { lat: 23.0335, lng: 72.5585, v: 0.76 }, // Swastik Cross Roads
    { lat: 23.0225, lng: 72.5695, v: 0.70 }, // Town Hall / Ashram Road
    { lat: 23.0128, lng: 72.5620, v: 0.65 }, // Paldi Circle
    { lat: 23.0482, lng: 72.5387, v: 0.60 }, // Helmet Cross Roads
  ],
  density: [
    { lat: 23.0395, lng: 72.5068, v: 0.98 },
    { lat: 23.0302, lng: 72.5072, v: 0.95 },
    { lat: 23.0182, lng: 72.5050, v: 0.90 },
    { lat: 23.0335, lng: 72.5585, v: 0.92 },
    { lat: 23.0255, lng: 72.5585, v: 0.88 },
    { lat: 23.0482, lng: 72.5387, v: 0.94 },
    { lat: 23.0355, lng: 72.5290, v: 0.87 },
    { lat: 23.0222, lng: 72.5182, v: 0.89 },
    { lat: 23.0425, lng: 72.5695, v: 0.85 },
    { lat: 23.0225, lng: 72.5695, v: 0.84 },
    { lat: 23.0128, lng: 72.5620, v: 0.81 },
    { lat: 23.0600, lng: 72.6296, v: 0.83 },
    { lat: 22.9991, lng: 72.6038, v: 0.86 },
    { lat: 23.0929, lng: 72.5867, v: 0.79 },
    { lat: 23.0273, lng: 72.6015, v: 0.82 },
    { lat: 23.0154, lng: 72.5063, v: 0.76 },
  ],
};

// Canvas heatmap layer matching Image 3 (Soft purple -> Radiant orange -> Golden yellow)
function HeatmapCanvas({ heatmapMode }: { heatmapMode: Exclude<HeatmapMode, "off"> }) {
  const map = useMap();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paletteCache = useRef<Record<string, Uint8ClampedArray>>({});

  const getPalette = useCallback((mode: Exclude<HeatmapMode, "off">): Uint8ClampedArray => {
    if (paletteCache.current[mode]) return paletteCache.current[mode];

    const pCanvas = document.createElement("canvas");
    pCanvas.width = 256;
    pCanvas.height = 1;
    const pCtx = pCanvas.getContext("2d");
    if (!pCtx) return new Uint8ClampedArray(256 * 4);

    const grad = pCtx.createLinearGradient(0, 0, 256, 1);

    if (mode === "speed") {
      grad.addColorStop(0.0, "rgba(168, 85, 247, 0)");
      grad.addColorStop(0.18, "rgba(168, 85, 247, 0.35)");
      grad.addColorStop(0.45, "rgba(249, 115, 22, 0.70)");
      grad.addColorStop(0.75, "rgba(239, 68, 68, 0.90)");
      grad.addColorStop(1.0, "rgba(254, 202, 202, 0.98)");
    } else if (mode === "blacklist") {
      grad.addColorStop(0.0, "rgba(147, 51, 234, 0)");
      grad.addColorStop(0.22, "rgba(219, 39, 119, 0.40)");
      grad.addColorStop(0.55, "rgba(225, 29, 72, 0.78)");
      grad.addColorStop(0.85, "rgba(185, 28, 28, 0.92)");
      grad.addColorStop(1.0, "rgba(254, 226, 226, 0.98)");
    } else {
      // Signature Image 3: Soft Lavender / Purple -> Vivid Tangerine / Coral Orange -> Golden Yellow Core
      grad.addColorStop(0.0, "rgba(168, 85, 247, 0)");
      grad.addColorStop(0.12, "rgba(168, 85, 247, 0.28)");
      grad.addColorStop(0.32, "rgba(192, 132, 252, 0.55)");
      grad.addColorStop(0.52, "rgba(249, 115, 22, 0.75)");
      grad.addColorStop(0.72, "rgba(251, 146, 60, 0.88)");
      grad.addColorStop(0.88, "rgba(250, 204, 21, 0.94)");
      grad.addColorStop(1.0, "rgba(254, 240, 138, 0.99)");
    }

    pCtx.fillStyle = grad;
    pCtx.fillRect(0, 0, 256, 1);
    const data = pCtx.getImageData(0, 0, 256, 1).data;
    paletteCache.current[mode] = data;
    return data;
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !map) return;

    const size = map.getSize();
    if (size.x <= 0 || size.y <= 0) return;

    // Reposition canvas in Leaflet overlayPane so it locks to map coordinate system
    const topLeft = map.containerPointToLayerPoint([0, 0]);
    L.DomUtil.setPosition(canvas, topLeft);

    if (canvas.width !== size.x || canvas.height !== size.y) {
      canvas.width = size.x;
      canvas.height = size.y;
    }

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, size.x, size.y);

    const zoom = map.getZoom();
    // Dynamic smooth blur radius scaling with zoom level (creates continuous density field like Image 3)
    const radius = Math.max(50, Math.min(150, Math.round(65 * Math.pow(1.18, zoom - 12))));

    // Pass 1: Draw radial alpha accumulation
    const points = HEAT_POINTS[heatmapMode] || [];
    for (const pt of points) {
      try {
        const layerPt = map.latLngToLayerPoint([pt.lat, pt.lng]);
        const x = layerPt.x - topLeft.x;
        const y = layerPt.y - topLeft.y;

        // Skip points outside extended bounds
        if (x < -radius * 2 || x > size.x + radius * 2 || y < -radius * 2 || y > size.y + radius * 2) {
          continue;
        }

        const radGrd = ctx.createRadialGradient(x, y, 0, x, y, radius);
        const alpha = Math.min(1, Math.max(0.15, pt.v * 0.75));
        radGrd.addColorStop(0, `rgba(0,0,0,${alpha})`);
        radGrd.addColorStop(0.35, `rgba(0,0,0,${alpha * 0.58})`);
        radGrd.addColorStop(0.70, `rgba(0,0,0,${alpha * 0.20})`);
        radGrd.addColorStop(1, "rgba(0,0,0,0)");

        ctx.fillStyle = radGrd;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      } catch {
        // Skip invalid coordinates
      }
    }

    // Pass 2: Map accumulated alpha through the 256-color palette lookup table
    const imgData = ctx.getImageData(0, 0, size.x, size.y);
    const pixels = imgData.data;
    const palette = getPalette(heatmapMode);

    for (let i = 0; i < pixels.length; i += 4) {
      const alpha = pixels[i + 3];
      if (alpha > 0) {
        const lutIndex = alpha * 4;
        pixels[i] = palette[lutIndex];         // R
        pixels[i + 1] = palette[lutIndex + 1]; // G
        pixels[i + 2] = palette[lutIndex + 2]; // B
        pixels[i + 3] = palette[lutIndex + 3]; // A
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }, [map, heatmapMode, getPalette]);

  useEffect(() => {
    const pane = map.getPanes().overlayPane;
    const canvas = document.createElement("canvas");
    canvas.style.position = "absolute";
    canvas.style.top = "0";
    canvas.style.left = "0";
    canvas.style.pointerEvents = "none";
    canvas.style.zIndex = "350";
    pane.appendChild(canvas);
    canvasRef.current = canvas;

    const onUpdate = () => draw();
    map.on("viewreset", onUpdate);
    map.on("move", onUpdate);
    map.on("moveend", onUpdate);
    map.on("zoom", onUpdate);
    map.on("zoomend", onUpdate);
    map.on("resize", onUpdate);

    // Initial render with micro-tick to ensure accurate map dimensions
    const timer = setTimeout(onUpdate, 30);

    return () => {
      clearTimeout(timer);
      map.off("viewreset", onUpdate);
      map.off("move", onUpdate);
      map.off("moveend", onUpdate);
      map.off("zoom", onUpdate);
      map.off("zoomend", onUpdate);
      map.off("resize", onUpdate);
      if (canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
      canvasRef.current = null;
    };
  }, [map, draw]);

  // Redraw when mode changes
  useEffect(() => {
    draw();
  }, [heatmapMode, draw]);

  return null;
}

function statusColor(status: Camera["status"]): string {
  if (status === "active") return "#15803D";
  if (status === "offline") return "#DC2626";
  return "#B45309";
}

function densityToColor(d: number): string {
  if (d === 0) return "rgba(220,38,38,0)";
  if (d < 30) return "rgba(34,197,94,0.25)";
  if (d < 55) return "rgba(234,179,8,0.28)";
  if (d < 75) return "rgba(249,115,22,0.30)";
  return "rgba(220,38,38,0.32)";
}

function densityRadius(d: number): number {
  return 80 + d * 1.8;
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length) {
      const bounds = L.latLngBounds(points);
      const fit = () => {
        map.invalidateSize({ pan: false });
        map.fitBounds(bounds, { padding: [38, 38], maxZoom: 14, animate: false });
      };
      fit();
      const observer = new ResizeObserver(fit);
      observer.observe(map.getContainer());
      return () => observer.disconnect();
    }
  }, [JSON.stringify(points), map]);
  return null;
}

function MapAreaController({ selectedArea }: { selectedArea?: AhmedabadArea | null }) {
  const map = useMap();
  useEffect(() => {
    if (selectedArea) {
      map.flyToBounds(selectedArea.bounds, {
        padding: [40, 40],
        maxZoom: 15,
        duration: 1.2,
      });
    } else {
      map.flyTo(AHM_CENTER, 12, { duration: 1.2 });
    }
  }, [selectedArea, map]);
  return null;
}

export default function LeafletMap({
  mode = "live", visits, selectedVisit, selectVisit,
  trajectoryHops = [],
  highlightCameraId,
  onCameraClick,
  showDensity = false,
  heatmapMode = "off",
  selectedArea = null,
  showHeatmap = true,
}: LeafletMapProps) {
  const camMap = Object.fromEntries(CAMERAS.map(c => [c.id, c]));
  const trajectoryIds = new Set(trajectoryHops.map(h => h.cameraId));

  const pathPoints: [number, number][] = visits ? visits.map(v=>[v.lat,v.lng]) : trajectoryHops
    .map(h => camMap[h.cameraId])
    .filter(Boolean)
    .map(c => [c.lat, c.lng]);

  function cameraNodeStyle(cam: Camera) {
    const isInPath = trajectoryIds.has(cam.id);
    const isHighlighted = highlightCameraId === cam.id;
    const dimmed = mode === "trajectory" && trajectoryHops.length > 0 && !isInPath;
    const hopIndex = trajectoryHops.findIndex(h => h.cameraId === cam.id);

    return {
      radius: isHighlighted ? 14 : isInPath && mode === "trajectory" ? 10 : 7,
      pathOptions: {
        color: isInPath && mode === "trajectory" ? "#2455E8" :
          isHighlighted ? "#2455E8" :
          statusColor(cam.status),
        fillColor: isInPath && mode === "trajectory" ? "#2455E8" :
          cam.status === "active" ? "#F0FDF4" :
          cam.status === "offline" ? "#FEF2F2" : "#FFFBEB",
        fillOpacity: dimmed ? 0.2 : 1,
        weight: isHighlighted ? 3 : 2,
        opacity: dimmed ? 0.3 : 1,
      },
      hopIndex,
    };
  }

  return (
    <MapContainer
      center={AHM_CENTER}
      zoom={12}
      style={{ width: "100%", height: "100%" }}
      zoomControl={true}
      attributionControl={true}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />

      {/* Map controller to fly/zoom to selected area */}
      {mode !== "trajectory" && <MapAreaController selectedArea={selectedArea} />}

      {/* High-fidelity Canvas Heatmap Layer */}
      {heatmapMode !== "off" && <HeatmapCanvas heatmapMode={heatmapMode} />}

      {/* Selected Area Polygon Boundary */}
      {selectedArea && (
        <Polygon
          positions={selectedArea.polygonCoords}
          pathOptions={{
            color: selectedArea.congestionIndex >= 80 ? "#DC2626" : selectedArea.congestionIndex >= 65 ? "#EA580C" : "#2563EB",
            fillColor: selectedArea.congestionIndex >= 80 ? "#EF4444" : selectedArea.congestionIndex >= 65 ? "#F97316" : "#3B82F6",
            fillOpacity: 0.16,
            weight: 2.5,
            dashArray: "6, 6",
          }}
        />
      )}

      {/* Targeted Area Thermal Congestion Heatmap Layers */}
      {selectedArea && showHeatmap && (
        <>
          {/* Broad sector ambient thermal field */}
          <CircleMarker
            center={selectedArea.center}
            radius={75}
            pathOptions={{
              color: "transparent",
              fillColor: selectedArea.congestionIndex >= 80 ? "#DC2626" : selectedArea.congestionIndex >= 65 ? "#EA580C" : "#F59E0B",
              fillOpacity: 0.32,
            }}
          />
          {/* Intense core chokepoint hotspot */}
          <CircleMarker
            center={selectedArea.center}
            radius={45}
            pathOptions={{
              color: "transparent",
              fillColor: selectedArea.congestionIndex >= 80 ? "#991B1B" : selectedArea.congestionIndex >= 65 ? "#C2410C" : "#D97706",
              fillOpacity: 0.58,
            }}
          />
          {/* Hotspots over cameras in the selected area */}
          {selectedArea.cameraIds.map(camId => {
            const c = CAMERAS.find(cam => cam.id === camId);
            if (!c) return null;
            return (
              <CircleMarker
                key={c.id + "-heat"}
                center={[c.lat, c.lng]}
                radius={32}
                pathOptions={{
                  color: "transparent",
                  fillColor: selectedArea.congestionIndex >= 80 ? "#EF4444" : "#F97316",
                  fillOpacity: 0.62,
                }}
              />
            );
          })}
        </>
      )}

      {/* Legacy density circles (analytics mode when no specific area is selected) */}
      {showDensity && !selectedArea && heatmapMode === "off" && CAMERAS.map(cam => {
        const d = CAMERA_DENSITY[cam.id] ?? 0;
        if (d === 0) return null;
        return (
          <CircleMarker
            key={cam.id + "-density"}
            center={[cam.lat, cam.lng]}
            radius={densityRadius(d) / 10}
            pathOptions={{ color: "transparent", fillColor: densityToColor(d), fillOpacity: 0.6, weight: 0 }}
          />
        );
      })}

      {/* Trajectory path */}
      {mode === "trajectory" && pathPoints.length >= 2 && (
        <>
          <Polyline positions={pathPoints} pathOptions={{ color: "rgba(36,85,232,0.15)", weight: 14, lineCap: "round", lineJoin: "round" }} />
          <Polyline positions={pathPoints} pathOptions={{ dashArray: visits ? "6 8":undefined, color: "#2455E8", weight: 3.5, lineCap: "round", lineJoin: "round" }} />
        </>
      )}

      {/* Camera markers */}
      {visits && [...new Set(visits.map(v=>v.camera))].map(id=>{
        const stops=visits.filter(v=>v.camera===id)
        const selected=stops.some(v=>v.id===selectedVisit)
        return <CircleMarker key={id} center={[stops[0].lat,stops[0].lng]} radius={selected?12:8}
          pathOptions={{color:"white",fillColor:selected?"#112446":"#2455e8",fillOpacity:1}}>
          <Popup><strong>{stops[0].name}</strong>
            {stops.map(v=><button key={v.id} className="block py-1 text-blue" onClick={()=>selectVisit?.(v.id)}>
              {new Date(v.firstUTC).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST
            </button>)}
          </Popup>
        </CircleMarker>
      })}
      {!visits && CAMERAS.map(cam => {
        const { radius, pathOptions, hopIndex } = cameraNodeStyle(cam);
        const hop = trajectoryHops.find(h => h.cameraId === cam.id);
        const isInPath = trajectoryIds.has(cam.id);

        return (
          <CircleMarker
            key={cam.id}
            center={[cam.lat, cam.lng]}
            radius={radius}
            pathOptions={pathOptions}
            eventHandlers={{ click: () => onCameraClick?.(cam) }}
          >
            <Popup maxWidth={260} className="marg-popup">
              <div style={{ fontFamily: "var(--font-sans)", padding: "2px 0" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>{cam.name}</div>
                <div style={{ fontSize: 11, color: "#5C6880", marginBottom: 8 }}>{cam.location}</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 8 }}>
                  <div style={{ background: "#F4F5F7", borderRadius: 4, padding: "5px 7px" }}>
                    <div style={{ fontSize: 9, color: "#8C96AA", marginBottom: 1 }}>STATUS</div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: statusColor(cam.status), textTransform: "capitalize" }}>{cam.status}</div>
                  </div>
                  <div style={{ background: "#F4F5F7", borderRadius: 4, padding: "5px 7px" }}>
                    <div style={{ fontSize: 9, color: "#8C96AA", marginBottom: 1 }}>DETECTIONS</div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#2455E8", fontFamily: "monospace" }}>{cam.detectionCount.toLocaleString("en-IN")}</div>
                  </div>
                </div>
                {isInPath && hop && (
                  <div style={{ background: "#EEF2FD", borderRadius: 5, padding: "6px 8px", marginBottom: 6 }}>
                    <div style={{ fontSize: 9, color: "#2455E8", marginBottom: 2, fontWeight: 600 }}>TRAJECTORY HOP {hopIndex + 1}</div>
                    <div style={{ fontSize: 11, color: "#0C1829", fontFamily: "monospace", fontWeight: 700 }}>{hop.timestamp}</div>
                    {hop.confidence !== undefined && (
                      <div style={{ fontSize: 10, color: "#5C6880" }}>
                        Confidence: {Math.round(hop.confidence * 100)}%{hop.speed !== undefined ? ` · ${hop.speed} km/h` : ""}
                      </div>
                    )}
                  </div>
                )}
                <div style={{ fontSize: 9, color: "#8C96AA", fontFamily: "monospace" }}>
                  {cam.id} · {cam.lat.toFixed(4)}, {cam.lng.toFixed(4)}
                </div>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}

      {mode === "trajectory" && pathPoints.length > 0 && <FitBounds points={pathPoints} />}
    </MapContainer>
  );
}
