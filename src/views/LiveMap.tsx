import { useState, useEffect } from "react";
import LeafletMap from "../components/LeafletMap";
import type { HeatmapMode } from "../components/LeafletMap";
import { CAMERAS, INITIAL_ALERTS, LIVE_STATS, RECENT_DETECTIONS, type Camera, type AlertItem } from "../data/mock";
import { Radio, X, Wifi, WifiOff, Wrench, Activity, TrendingUp, Layers, Flame, Zap, ShieldAlert, Users } from "lucide-react";

const TOP_CORRIDORS = [
  { name: "SG Highway N", from: "Thaltej", to: "Chandkheda", cong: 88, speed: 18, delta: "+6" },
  { name: "CG Road", from: "Swastik", to: "Law Garden", cong: 82, speed: 21, delta: "+4" },
  { name: "Sarkhej–Gandhinagar", from: "ISKCON", to: "Naroda", cong: 74, speed: 26, delta: "+2" },
  { name: "Naroda Road", from: "Narol", to: "Kathwada", cong: 61, speed: 31, delta: "−1" },
  { name: "Satellite Road", from: "Satellite", to: "Vastrapur", cong: 55, speed: 34, delta: "−3" },
];

interface LiveMapProps {
  onNavigateToAlerts: () => void;
}

const SEVERITY_COLOR: Record<string, string> = { HIGH: "#DC2626", MEDIUM: "#B45309", LOW: "#15803D" };
const SEVERITY_BG: Record<string, string> = { HIGH: "#FEF2F2", MEDIUM: "#FFFBEB", LOW: "#F0FDF4" };
const TYPE_LABEL: Record<string, string> = { BLACKLIST: "Blacklist", SPEED: "Speed", LOITER: "Loiter", ZONE: "Zone", ANOMALY: "Anomaly" };

function MiniKpi({ label, value, color = "#0C1829", bg = "#F4F5F7", border = "#E0E3EA" }: {
  label: string; value: string | number; color?: string; bg?: string; border?: string;
}) {
  return (
    <div style={{ background: bg, border: `1px solid ${border}`, borderRadius: 7, padding: "11px 14px", flex: 1 }}>
      <div style={{ fontSize: 10, color: "#8C96AA", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>{label}</div>
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 20, fontWeight: 800, color, letterSpacing: "-0.02em", lineHeight: 1 }}>{typeof value === "number" ? value.toLocaleString("en-IN") : value}</div>
    </div>
  );
}

export default function LiveMap({ onNavigateToAlerts }: LiveMapProps) {
  const [selectedCamera, setSelectedCamera] = useState<Camera | null>(null);
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>(() => {
    try {
      const saved = localStorage.getItem("marg_drashti_heatmap");
      if (saved && ["off", "congestion", "speed", "blacklist", "density"].includes(saved)) {
        return saved as HeatmapMode;
      }
    } catch {}
    return "density";
  });

  const changeHeatmapMode = (mode: HeatmapMode) => {
    setHeatmapMode(mode);
    try {
      localStorage.setItem("marg_drashti_heatmap", mode);
    } catch {}
  };
  const [liveAlerts, setLiveAlerts] = useState<AlertItem[]>(INITIAL_ALERTS.filter(a => !a.resolved));
  const [recentDetections, setRecentDetections] = useState(RECENT_DETECTIONS);
  const [ticker, setTicker] = useState(0);
  const [newAlertBadge, setNewAlertBadge] = useState(false);
  const [liveCount, setLiveCount] = useState(LIVE_STATS.totalDetectionsToday);

  useEffect(() => {
    const t = setInterval(() => {
      setTicker(n => n + 1);
      setLiveCount(n => n + Math.floor(Math.random() * 4) + 1);
    }, 2800);
    return () => clearInterval(t);
  }, []);

  // Rotate recent detections
  useEffect(() => {
    if (ticker > 0 && ticker % 3 === 0) {
      const cam = CAMERAS[ticker % CAMERAS.length];
      const plates = ["GJ01AB3441", "GJ02KL8812", "GJ01PQ0091", "GJ27EF5512", "22BH5678CD", "GJ01HJ2201", "GJ02RS4490", "GJ01KL7731"];
      const newRead = {
        plate: plates[ticker % plates.length],
        camera: cam.id,
        time: "just now",
        conf: 88 + Math.floor(Math.random() * 11),
      };
      setRecentDetections(prev => [newRead, ...prev.slice(0, 9)].map((d, i) => ({
        ...d,
        time: i === 0 ? "just now" : i < 3 ? `${i * 14}s ago` : `${Math.round(i * 0.4)}m ago`,
      })));
    }
    if (ticker > 0 && ticker % 8 === 0) {
      const cam = CAMERAS[ticker % CAMERAS.length];
      const plates = ["GJ01AB1234", "GJ02PQ3301", "GJ01GH7612"];
      const newAlert: AlertItem = {
        id: `ALT-SIM-${ticker}`,
        type: "SPEED",
        plate: plates[ticker % 3],
        cameraId: cam.id,
        cameraName: cam.name,
        timestamp: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        resolved: false,
        details: "Speed threshold exceeded.",
        severity: "LOW",
      };
      setLiveAlerts(prev => [newAlert, ...prev].slice(0, 12));
      setNewAlertBadge(true);
      setTimeout(() => setNewAlertBadge(false), 3500);
    }
  }, [ticker]);

  const activeCount = CAMERAS.filter(c => c.status === "active").length;
  const offlineCount = CAMERAS.filter(c => c.status === "offline").length;
  const maintCount = CAMERAS.filter(c => c.status === "maintenance").length;

  return (
    <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
      {/* Map + KPI column */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* KPI strip */}
        <div style={{
          background: "#fff", borderBottom: "1px solid #E0E3EA",
          padding: "12px 20px",
          display: "flex", gap: 10, alignItems: "stretch",
        }}>
          <MiniKpi label="Total Reads" value={liveCount} color="#2455E8" bg="#EEF2FD" border="#C7D4F8" />
          <MiniKpi label="Active Cameras" value={`${activeCount}/${CAMERAS.length}`} color="#15803D" bg="#F0FDF4" border="#BBF7D0" />
          <MiniKpi label="Live Vehicles" value={LIVE_STATS.activeVehicles + ticker} />
          <MiniKpi label="Avg Speed" value={`${LIVE_STATS.avgCitySpeed} km/h`} color="#B45309" bg="#FFFBEB" border="#FDE68A" />
          <MiniKpi label="Congestion" value={LIVE_STATS.congestionIndex} color={LIVE_STATS.congestionIndex > 75 ? "#DC2626" : "#B45309"} bg={LIVE_STATS.congestionIndex > 75 ? "#FEF2F2" : "#FFFBEB"} border={LIVE_STATS.congestionIndex > 75 ? "#FECACA" : "#FDE68A"} />
          <MiniKpi label="Active Alerts" value={liveAlerts.length} color="#DC2626" bg="#FEF2F2" border="#FECACA" />
          <div
            onClick={() => changeHeatmapMode(heatmapMode === "off" ? "density" : "off")}
            style={{
              background: heatmapMode !== "off" ? "#FFF7ED" : "#fff",
              border: `1.5px solid ${heatmapMode !== "off" ? "#F97316" : "#E0E3EA"}`,
              borderRadius: 7, padding: "8px 12px", cursor: "pointer",
              display: "flex", alignItems: "center", gap: 8, userSelect: "none",
            }}
            title="Click to toggle heatmap on/off"
          >
            <Flame size={16} color={heatmapMode !== "off" ? "#EA580C" : "#8C96AA"} />
            <div>
              <div style={{ fontSize: 9, color: "#8C96AA", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>HEATMAP</div>
              <div style={{ fontSize: 12, fontWeight: 800, color: heatmapMode !== "off" ? "#EA580C" : "#5C6880", textTransform: "capitalize" }}>
                {heatmapMode === "off" ? "Disabled" : heatmapMode}
              </div>
            </div>
          </div>
        </div>

        {/* Real Leaflet Map */}
        <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
          <LeafletMap
            mode="live"
            onCameraClick={setSelectedCamera}
            highlightCameraId={selectedCamera?.id}
            heatmapMode={heatmapMode}
          />

          {/* LIVE badge */}
          <div style={{
            position: "absolute", top: 12, left: 12, zIndex: 500,
            display: "flex", alignItems: "center", gap: 6,
            background: "rgba(255,255,255,0.95)",
            border: "1px solid #E0E3EA",
            borderRadius: 6, padding: "5px 10px",
            backdropFilter: "blur(8px)",
            boxShadow: "0 2px 8px rgba(12,24,41,0.07)",
          }}>
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#22C55E", boxShadow: "0 0 0 3px rgba(34,197,94,0.25)" }} />
            <span style={{ fontSize: 11, fontWeight: 700, color: "#0C1829" }}>LIVE</span>
            <span style={{ fontSize: 11, color: "#8C96AA" }}>· Ahmedabad, Gujarat</span>
          </div>

          {/* High-Visibility Floating Heatmap Control Bar */}
          <div style={{
            position: "absolute", top: 14, right: 14, zIndex: 1000,
            display: "flex", alignItems: "center", gap: 4,
            background: "rgba(255,255,255,0.98)",
            border: "1.5px solid #CBD5E1",
            borderRadius: 9, padding: "5px 8px",
            backdropFilter: "blur(10px)",
            boxShadow: "0 4px 16px rgba(12,24,41,0.12)",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 5, paddingRight: 6, borderRight: "1px solid #E2E8F0" }}>
              <Flame size={14} color="#EA580C" />
              <span style={{ fontSize: 11, fontWeight: 800, color: "#0F172A", letterSpacing: "0.04em" }}>
                HEATMAP:
              </span>
            </div>
            {([
              { id: "off", label: "Off", icon: Layers, bg: "#F1F5F9" },
              { id: "density", label: "Density", icon: Users, bg: "#2455E8" },
              { id: "congestion", label: "Congestion", icon: Flame, bg: "#DC2626" },
              { id: "speed", label: "Speed", icon: Zap, bg: "#B45309" },
              { id: "blacklist", label: "Blacklist", icon: ShieldAlert, bg: "#7C3AED" },
            ] as const).map(item => {
              const isActive = heatmapMode === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => changeHeatmapMode(item.id)}
                  style={{
                    display: "flex", alignItems: "center", gap: 4,
                    padding: "5px 9px", borderRadius: 6, border: "none", cursor: "pointer",
                    background: isActive ? item.bg : "transparent",
                    color: isActive ? (item.id === "off" ? "#0F172A" : "#fff") : "#64748B",
                    fontWeight: isActive ? 800 : 600, fontSize: 11, fontFamily: "var(--font-sans)",
                    transition: "all 0.15s", whiteSpace: "nowrap",
                  }}
                >
                  <Icon size={11} />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Heatmap legend */}
          {heatmapMode !== "off" && (() => {
            const legends: Record<Exclude<HeatmapMode, "off">, { label: string; stops: { color: string; text: string }[] }> = {
              congestion: {
                label: "Traffic Congestion Index",
                stops: [
                  { color: "#22C55E", text: "Free flow" },
                  { color: "#EAB308", text: "Slow" },
                  { color: "#F97316", text: "Heavy" },
                  { color: "#DC2626", text: "Gridlock" },
                ],
              },
              speed: {
                label: "Speed Violations / km",
                stops: [
                  { color: "#FBbf24", text: "Low" },
                  { color: "#F97316", text: "Moderate" },
                  { color: "#EF4444", text: "High" },
                ],
              },
              blacklist: {
                label: "Blacklisted Vehicle Sightings",
                stops: [
                  { color: "#F87171", text: "Sparse" },
                  { color: "#DC2626", text: "Frequent" },
                  { color: "#7F1D1D", text: "Hotspot" },
                ],
              },
              density: {
                label: "Vehicle Density",
                stops: [
                  { color: "#A78BFA", text: "Low" },
                  { color: "#6366F1", text: "Medium" },
                  { color: "#2455E8", text: "High" },
                ],
              },
            };
            const leg = legends[heatmapMode];
            return (
              <div style={{
                position: "absolute", bottom: 28, left: 12, zIndex: 500,
                background: "rgba(255,255,255,0.96)", border: "1px solid var(--color-border)",
                borderRadius: 8, padding: "10px 12px",
                backdropFilter: "blur(10px)",
                boxShadow: "0 2px 10px rgba(12,24,41,0.10)",
                minWidth: 200,
              }}>
                <div style={{ fontSize: 9, fontWeight: 700, color: "var(--color-text-subtle)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 7, fontFamily: "var(--font-sans)" }}>
                  {leg.label}
                </div>
                {/* Gradient bar */}
                <div style={{ height: 8, borderRadius: 4, marginBottom: 6, background: `linear-gradient(to right, ${leg.stops.map(s => s.color).join(", ")})` }} />
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  {leg.stops.map((s, i) => (
                    <span key={i} style={{ fontSize: 9, color: "var(--color-text-muted)", fontFamily: "var(--font-sans)" }}>{s.text}</span>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Camera detail popup */}
          {selectedCamera && (
            <div style={{
              position: "absolute", top: 12, right: 12, zIndex: 500,
              width: 270, background: "#fff", border: "1px solid #E0E3EA",
              borderRadius: 10, boxShadow: "0 4px 20px rgba(12,24,41,0.10)",
              overflow: "hidden",
            }}>
              <div style={{
                padding: "11px 14px",
                background: selectedCamera.status === "active" ? "#F0FDF4" : selectedCamera.status === "offline" ? "#FEF2F2" : "#FFFBEB",
                borderBottom: "1px solid #E0E3EA",
                display: "flex", alignItems: "flex-start", justifyContent: "space-between",
              }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#0C1829" }}>{selectedCamera.name}</div>
                  <div style={{ fontSize: 11, color: "#5C6880", marginTop: 1 }}>{selectedCamera.location}</div>
                </div>
                <button onClick={() => setSelectedCamera(null)} style={{ border: "none", background: "none", cursor: "pointer", padding: 2 }}>
                  <X size={13} color="#8C96AA" />
                </button>
              </div>
              <div style={{ padding: "12px 14px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
                  <div>
                    <div style={{ fontSize: 9, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Status</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      {selectedCamera.status === "active" ? <Wifi size={11} color="#15803D" /> : selectedCamera.status === "offline" ? <WifiOff size={11} color="#DC2626" /> : <Wrench size={11} color="#B45309" />}
                      <span style={{ fontSize: 12, fontWeight: 600, color: selectedCamera.status === "active" ? "#15803D" : selectedCamera.status === "offline" ? "#DC2626" : "#B45309", textTransform: "capitalize" }}>
                        {selectedCamera.status}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 9, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Road</div>
                    <div style={{ fontSize: 11, fontWeight: 500, color: "#0C1829" }}>{selectedCamera.road}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 9, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Reads Today</div>
                    <div style={{ fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 700, color: "#2455E8" }}>
                      {selectedCamera.detectionCount.toLocaleString("en-IN")}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 9, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Last Read</div>
                    <div style={{ fontSize: 11, color: "#0C1829" }}>{selectedCamera.lastSeen}</div>
                  </div>
                </div>
                <div style={{ background: "#F4F5F7", borderRadius: 5, padding: "5px 8px" }}>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "#5C6880" }}>{selectedCamera.id}</span>
                  <span style={{ fontSize: 10, color: "#8C96AA", marginLeft: 8 }}>
                    {selectedCamera.lat.toFixed(4)}, {selectedCamera.lng.toFixed(4)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right sidebar */}
      <div style={{
        width: 300,
        borderLeft: "1px solid #E0E3EA",
        background: "#fff",
        display: "flex",
        flexDirection: "column",
        overflowY: "auto",
      }}>
        {/* Alert feed */}
        <div style={{ borderBottom: "1px solid #E0E3EA" }}>
          <div style={{
            padding: "12px 14px",
            display: "flex", alignItems: "center", justifyContent: "space-between",
            borderBottom: "1px solid #F4F5F7",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <Radio size={12} color="#DC2626" />
              <span style={{ fontSize: 12, fontWeight: 700, color: "#0C1829" }}>Live Alerts</span>
              {newAlertBadge && <span style={{ fontSize: 9, fontWeight: 700, background: "#DC2626", color: "#fff", borderRadius: 7, padding: "1px 5px" }}>NEW</span>}
            </div>
            <button onClick={onNavigateToAlerts} style={{ fontSize: 11, color: "#2455E8", fontWeight: 600, border: "none", background: "none", cursor: "pointer" }}>
              All →
            </button>
          </div>
          <div style={{ padding: "6px 10px" }}>
            {liveAlerts.slice(0, 5).map(a => (
              <div key={a.id} style={{
                background: SEVERITY_BG[a.severity],
                border: `1px solid ${SEVERITY_COLOR[a.severity]}22`,
                borderRadius: 6, padding: "8px 10px", marginBottom: 5,
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span style={{ fontSize: 9, fontWeight: 700, color: SEVERITY_COLOR[a.severity], textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    {TYPE_LABEL[a.type]}
                  </span>
                  <span style={{ fontSize: 9, color: "#8C96AA", fontFamily: "var(--font-mono)" }}>{a.timestamp}</span>
                </div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 800, color: "#0C1829" }}>{a.plate}</div>
                <div style={{ fontSize: 10, color: "#5C6880" }}>{a.cameraName}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent detections feed */}
        <div style={{ borderBottom: "1px solid #E0E3EA", flex: "0 0 auto" }}>
          <div style={{ padding: "12px 14px 8px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <Activity size={12} color="#2455E8" />
              <span style={{ fontSize: 12, fontWeight: 700, color: "#0C1829" }}>Detection Feed</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#22C55E" }} />
              <span style={{ fontSize: 10, color: "#8C96AA" }}>Live</span>
            </div>
          </div>
          <div style={{ padding: "0 10px 8px" }}>
            {recentDetections.slice(0, 8).map((d, i) => (
              <div key={i} style={{
                display: "flex", alignItems: "center",
                padding: "5px 6px", borderRadius: 5,
                borderBottom: "1px solid #F4F5F7",
                opacity: i === 0 ? 1 : 1 - i * 0.07,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 700, color: "#0C1829" }}>{d.plate}</span>
                  <span style={{ fontSize: 10, color: "#8C96AA", marginLeft: 7 }}>{d.camera}</span>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div style={{
                    fontSize: 9, fontWeight: 700,
                    color: d.conf >= 95 ? "#15803D" : d.conf >= 85 ? "#B45309" : "#DC2626",
                  }}>{d.conf}%</div>
                  <div style={{ fontSize: 9, color: "#8C96AA" }}>{d.time}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top corridors */}
        <div style={{ borderBottom: "1px solid #E0E3EA", padding: "12px 14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 9 }}>
            <TrendingUp size={12} color="#B45309" />
            <span style={{ fontSize: 12, fontWeight: 700, color: "#0C1829" }}>Top Congested Corridors</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {TOP_CORRIDORS.map((c, i) => (
              <div key={c.name} style={{ background: "#F8F9FB", border: "1px solid #E0E3EA", borderRadius: 6, padding: "7px 9px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: "#0C1829" }}>{c.name}</span>
                  <span style={{
                    fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 800,
                    color: c.cong >= 80 ? "#DC2626" : c.cong >= 65 ? "#B45309" : "#15803D",
                  }}>{c.cong}</span>
                </div>
                <div style={{ height: 3, background: "#E0E3EA", borderRadius: 2, overflow: "hidden", marginBottom: 4 }}>
                  <div style={{ width: `${c.cong}%`, height: "100%", background: c.cong >= 80 ? "#DC2626" : c.cong >= 65 ? "#B45309" : "#22C55E", borderRadius: 2 }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 9, color: "#8C96AA" }}>{c.from} → {c.to}</span>
                  <span style={{ fontSize: 9, color: "#8C96AA" }}>{c.speed} km/h · <span style={{ color: c.delta.startsWith("+") ? "#DC2626" : "#15803D", fontWeight: 600 }}>{c.delta}</span></span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Camera network health */}
        <div style={{ padding: "12px 14px" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#5C6880", marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Camera Network
          </div>
          <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
            <div style={{ flex: 1, textAlign: "center", background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 6, padding: "8px 4px" }}>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 18, fontWeight: 800, color: "#15803D" }}>{activeCount}</div>
              <div style={{ fontSize: 9, color: "#15803D", fontWeight: 600 }}>Active</div>
            </div>
            <div style={{ flex: 1, textAlign: "center", background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 6, padding: "8px 4px" }}>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 18, fontWeight: 800, color: "#DC2626" }}>{offlineCount}</div>
              <div style={{ fontSize: 9, color: "#DC2626", fontWeight: 6 }}>Offline</div>
            </div>
            <div style={{ flex: 1, textAlign: "center", background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 6, padding: "8px 4px" }}>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 18, fontWeight: 800, color: "#B45309" }}>{maintCount}</div>
              <div style={{ fontSize: 9, color: "#B45309", fontWeight: 600 }}>Maint.</div>
            </div>
          </div>

          {/* Camera list */}
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {CAMERAS.slice(0, 16).map(cam => (
              <div
                key={cam.id}
                onClick={() => setSelectedCamera(cam)}
                style={{
                  display: "flex", alignItems: "center", gap: 8,
                  padding: "5px 7px", borderRadius: 5,
                  cursor: "pointer", background: selectedCamera?.id === cam.id ? "#EEF2FD" : "transparent",
                  border: `1px solid ${selectedCamera?.id === cam.id ? "#C7D4F8" : "transparent"}`,
                }}
                onMouseEnter={e => { if (selectedCamera?.id !== cam.id) e.currentTarget.style.background = "#F4F5F7"; }}
                onMouseLeave={e => { if (selectedCamera?.id !== cam.id) e.currentTarget.style.background = "transparent"; }}
              >
                <div style={{ width: 6, height: 6, borderRadius: "50%", flexShrink: 0, background: cam.status === "active" ? "#22C55E" : cam.status === "offline" ? "#DC2626" : "#F59E0B" }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 500, color: "#0C1829", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cam.name}</div>
                </div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 9, color: cam.status === "active" ? "#5C6880" : "#8C96AA" }}>
                  {cam.status === "active" ? (cam.detectionCount / 1000).toFixed(1) + "k" : "—"}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
