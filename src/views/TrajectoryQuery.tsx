import { useState, useEffect } from "react";
import LeafletMap from "../components/LeafletMap";
import { VEHICLES, SEARCH_SUGGESTIONS, getCameraById, type Vehicle } from "../data/mock";
import { Search, AlertTriangle, Clock, MapPin, Camera, Gauge, Route, ChevronDown, ChevronUp, Users, Zap, Eye } from "lucide-react";

const CO_SIGHTED: Record<string, { plate: string; camera: string; timeDelta: string; type: string }[]> = {
  "GJ01MF4821": [
    { plate: "GJ01HB2290", camera: "CAM-001", timeDelta: "32s apart", type: "Auto" },
    { plate: "GJ02CD7743", camera: "CAM-006", timeDelta: "1m 14s apart", type: "Car" },
  ],
  "DL8CAF0012": [
    { plate: "TN10AZ5521", camera: "CAM-009", timeDelta: "18s apart", type: "SUV" },
    { plate: "GJ01AB3441", camera: "CAM-003", timeDelta: "2m 5s apart", type: "Car" },
  ],
  "22BH1234AB": [
    { plate: "GJ27EF5512", camera: "CAM-011", timeDelta: "45s apart", type: "Car" },
  ],
  "TN10AZ5521": [
    { plate: "DL8CAF0012", camera: "CAM-009", timeDelta: "18s apart", type: "SUV" },
    { plate: "GJ01PQ0091", camera: "CAM-014", timeDelta: "3m 10s apart", type: "Car" },
  ],
};

const ANOMALY_FLAGS: Record<string, { label: string; detail: string; severity: "HIGH" | "MEDIUM" | "LOW" }[]> = {
  "DL8CAF0012": [
    { label: "Impossible Speed Detected", detail: "CAM-003 → CAM-009 in 4m 20s over 28km route (387 km/h implied). Clock offset suspected.", severity: "HIGH" },
    { label: "Blacklisted Vehicle", detail: "Plate matches active blacklist entry BL-003. FIR: MH-2024-8821.", severity: "HIGH" },
  ],
  "TN10AZ5521": [
    { label: "Out-of-State Vehicle in Restricted Zone", detail: "TN-registered vehicle detected in Raj Bhavan Perimeter zone at 14:32.", severity: "MEDIUM" },
    { label: "Loitering Pattern", detail: "Detected at CAM-006 three times in 2h window. Possible surveillance pattern.", severity: "MEDIUM" },
  ],
  "GJ01MF4821": [
    { label: "High-Frequency Sighting", detail: "7 camera sightings in 3.2h — above average for vehicle class. Route consistent.", severity: "LOW" },
  ],
};

// Simulated plate crop images (real car/road photos from Unsplash)
const CROP_IMAGES = [
  "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=180&h=80&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=180&h=80&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=180&h=80&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?w=180&h=80&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=180&h=80&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=180&h=80&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1590362891991-f776e747a588?w=180&h=80&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=180&h=80&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1580414057403-c5f451f30e1c?w=180&h=80&fit=crop&auto=format",
];

function ScorePill({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100);
  const color = pct >= 90 ? "#15803D" : pct >= 80 ? "#B45309" : "#DC2626";
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
      <div style={{ fontSize: 9, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</div>
      <div style={{ width: "100%", height: 3, background: "#E0E3EA", borderRadius: 2, overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 2 }} />
      </div>
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color }}>{pct}%</div>
    </div>
  );
}

function HopCard({ hop, index, camera, isSelected, onClick, cropUrl }: {
  hop: any; index: number; camera: any; isSelected: boolean; onClick: () => void; cropUrl: string;
}) {
  const [showProof, setShowProof] = useState(false);

  return (
    <div
      style={{
        background: isSelected ? "#EEF2FD" : "#fff",
        border: `1px solid ${isSelected ? "#2455E8" : "#E0E3EA"}`,
        borderRadius: 8, marginBottom: 6,
        overflow: "hidden",
        transition: "all 0.15s",
      }}
    >
      {/* Main hop row */}
      <div
        onClick={onClick}
        style={{ padding: "10px 12px", cursor: "pointer" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 7 }}>
          <div style={{
            width: 22, height: 22, borderRadius: "50%",
            background: isSelected ? "#2455E8" : "#F4F5F7",
            border: `2px solid ${isSelected ? "#2455E8" : "#E0E3EA"}`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 10, fontWeight: 700, color: isSelected ? "#fff" : "#5C6880",
            fontFamily: "var(--font-mono)", flexShrink: 0,
          }}>{index + 1}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "#0C1829" }}>{camera?.name ?? hop.cameraId}</div>
            <div style={{ fontSize: 10, color: "#8C96AA" }}>{hop.direction} bound{hop.speed ? ` · ${hop.speed} km/h` : ""}</div>
          </div>
          <div style={{
            fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 600,
            color: "#5C6880", background: "#F4F5F7", borderRadius: 4, padding: "2px 7px",
          }}>
            {hop.timestamp}
          </div>
        </div>

        {/* Plate + confidence */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <div style={{
            fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 700, color: "#0C1829",
            background: "#F8F9FB", border: "1px solid #E0E3EA", borderRadius: 5,
            padding: "3px 9px", letterSpacing: "0.08em",
          }}>{hop.plate}</div>
          <div style={{
            fontSize: 10, fontWeight: 700,
            color: hop.confidence >= 0.9 ? "#15803D" : "#B45309",
            background: hop.confidence >= 0.9 ? "#F0FDF4" : "#FFFBEB",
            border: `1px solid ${hop.confidence >= 0.9 ? "#BBF7D0" : "#FDE68A"}`,
            borderRadius: 4, padding: "2px 6px",
          }}>{Math.round(hop.confidence * 100)}% conf.</div>
        </div>

        {/* Score breakdown */}
        <div style={{ background: "#F8F9FB", borderRadius: 5, padding: "7px 10px", display: "flex", gap: 10 }}>
          <ScorePill label="Plate" value={hop.plateScore} />
          <div style={{ width: 1, background: "#E0E3EA" }} />
          <ScorePill label="Time" value={hop.timeScore} />
          <div style={{ width: 1, background: "#E0E3EA" }} />
          <ScorePill label="Visual" value={hop.visualScore} />
        </div>
      </div>

      {/* Proof Gallery toggle */}
      <div
        onClick={() => setShowProof(p => !p)}
        style={{
          padding: "6px 12px",
          borderTop: "1px solid #F0F1F5",
          display: "flex", alignItems: "center", gap: 5, cursor: "pointer",
          background: showProof ? "#F0F9FF" : "#FAFBFC",
        }}
      >
        <Camera size={10} color="#5C6880" />
        <span style={{ fontSize: 10, color: "#5C6880", fontWeight: 600 }}>Plate Crop Evidence</span>
        {showProof ? <ChevronUp size={10} color="#5C6880" style={{ marginLeft: "auto" }} /> : <ChevronDown size={10} color="#5C6880" style={{ marginLeft: "auto" }} />}
      </div>
      {showProof && (
        <div style={{ padding: "8px 12px 10px", background: "#F8F9FB", borderTop: "1px solid #F0F1F5" }}>
          <img
            src={cropUrl}
            alt={`Plate crop at ${camera?.name}`}
            style={{ width: "100%", height: 72, objectFit: "cover", borderRadius: 6, border: "1px solid #E0E3EA", marginBottom: 6 }}
            loading="lazy"
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
            {[
              { label: "Camera", value: hop.cameraId },
              { label: "OCR Engine", value: "PP-OCRv4" },
              { label: "GPS", value: `${getCameraById(hop.cameraId)?.lat.toFixed(4) ?? "—"}, ${getCameraById(hop.cameraId)?.lng.toFixed(4) ?? "—"}` },
            ].map(f => (
              <div key={f.label} style={{ background: "#fff", border: "1px solid #E0E3EA", borderRadius: 4, padding: "4px 6px" }}>
                <div style={{ fontSize: 8, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 1 }}>{f.label}</div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 9, color: "#0C1829", fontWeight: 600 }}>{f.value}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface TrajectoryQueryProps {
  initialPlate?: string;
  onClearInitialPlate?: () => void;
}

export default function TrajectoryQuery({ initialPlate, onClearInitialPlate }: TrajectoryQueryProps) {
  const [query, setQuery] = useState(initialPlate ?? "");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [selectedHop, setSelectedHop] = useState<number | null>(null);
  const [searching, setSearching] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (initialPlate) {
      setQuery(initialPlate);
      const found = VEHICLES.find(v => v.plate === initialPlate);
      setSearching(true);
      setTimeout(() => {
        setSearching(false);
        if (found) { setVehicle(found); setNotFound(false); }
        else { setVehicle(null); setNotFound(true); }
        onClearInitialPlate?.();
      }, 800);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = SEARCH_SUGGESTIONS.filter(s => s.toLowerCase().includes(query.toLowerCase()) && s !== query);

  const handleSearch = (plate?: string) => {
    const p = (plate || query).toUpperCase().replace(/\s/g, "");
    if (!p) return;
    setQuery(p);
    setShowSuggestions(false);
    setSearching(true);
    setNotFound(false);
    setSelectedHop(null);
    setTimeout(() => {
      const found = VEHICLES.find(v => v.plate === p);
      setSearching(false);
      if (found) { setVehicle(found); setNotFound(false); }
      else { setVehicle(null); setNotFound(true); }
    }, 800);
  };

  const trajectoryHops = vehicle?.trajectory.filter(h => h.cameraId) ?? [];
  const highlightId = selectedHop !== null ? trajectoryHops[selectedHop]?.cameraId : undefined;

  return (
    <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
      {/* Left panel */}
      <div style={{ width: 380, borderRight: "1px solid #E0E3EA", background: "#fff", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Search */}
        <div style={{ padding: "18px 18px 14px", borderBottom: "1px solid #E0E3EA" }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "#8C96AA", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Plate Number Search
          </div>
          <div style={{ position: "relative" }}>
            <Search size={13} color="#8C96AA" style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)" }} />
            <input
              value={query}
              onChange={e => { setQuery(e.target.value.toUpperCase()); setShowSuggestions(true); setNotFound(false); }}
              onKeyDown={e => { if (e.key === "Enter") handleSearch(); if (e.key === "Escape") setShowSuggestions(false); }}
              onFocus={e => { setShowSuggestions(true); e.currentTarget.style.borderColor = "#2455E8"; e.currentTarget.style.background = "#fff"; }}
              onBlur={e => { setTimeout(() => setShowSuggestions(false), 150); e.currentTarget.style.borderColor = "#E0E3EA"; e.currentTarget.style.background = "#F8F9FB"; }}
              placeholder="e.g. GJ01MF4821"
              style={{
                width: "100%", padding: "9px 11px 9px 32px",
                fontSize: 14, fontFamily: "var(--font-mono)", fontWeight: 600, letterSpacing: "0.05em",
                border: "1.5px solid #E0E3EA", borderRadius: 7, outline: "none",
                color: "#0C1829", background: "#F8F9FB", boxSizing: "border-box",
              }}
            />
            {showSuggestions && filtered.length > 0 && (
              <div style={{
                position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0,
                background: "#fff", border: "1px solid #E0E3EA", borderRadius: 8,
                boxShadow: "0 4px 20px rgba(12,24,41,0.08)", overflow: "hidden", zIndex: 100,
              }}>
                {filtered.slice(0, 6).map(s => {
                  const v = VEHICLES.find(vv => vv.plate === s);
                  return (
                    <button key={s} onMouseDown={() => handleSearch(s)} style={{
                      width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
                      padding: "8px 12px", border: "none", background: "none", cursor: "pointer",
                      borderBottom: "1px solid #F4F5F7",
                    }} onMouseEnter={e => (e.currentTarget.style.background = "#F4F5F7")} onMouseLeave={e => (e.currentTarget.style.background = "none")}>
                      <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: 13, color: "#0C1829" }}>{s}</span>
                      {v?.blacklisted && <span style={{ fontSize: 9, fontWeight: 700, background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA", borderRadius: 4, padding: "1px 5px" }}>BLACKLISTED</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <button
            onClick={() => handleSearch()}
            disabled={searching || !query}
            style={{
              width: "100%", marginTop: 7, padding: "9px",
              background: searching || !query ? "#F4F5F7" : "#2455E8",
              color: searching || !query ? "#8C96AA" : "#fff",
              border: "none", borderRadius: 7, cursor: searching || !query ? "not-allowed" : "pointer",
              fontSize: 12, fontWeight: 700, transition: "background 0.15s",
            }}
          >
            {searching ? "Searching…" : "Reconstruct Trajectory"}
          </button>
        </div>

        {/* Scrollable results */}
        <div style={{ flex: 1, overflowY: "auto" }}>
          {notFound && (
            <div style={{ padding: "28px 20px", textAlign: "center" }}>
              <Search size={28} color="#E0E3EA" style={{ marginBottom: 10 }} />
              <div style={{ fontSize: 13, fontWeight: 600, color: "#5C6880", marginBottom: 5 }}>No trajectory found</div>
              <div style={{ fontSize: 11, color: "#8C96AA" }}>
                No detections for <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}>{query}</span> in the last 24 hours.
              </div>
            </div>
          )}

          {vehicle && !searching && (
            <>
              {/* Vehicle header */}
              <div style={{ padding: "14px 16px", borderBottom: "1px solid #E0E3EA" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <div style={{ fontFamily: "var(--font-mono)", fontSize: 19, fontWeight: 800, color: "#0C1829", letterSpacing: "0.07em" }}>
                    {vehicle.plate}
                  </div>
                  {vehicle.blacklisted && (
                    <div style={{ display: "flex", alignItems: "center", gap: 5, background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 5, padding: "3px 8px" }}>
                      <AlertTriangle size={10} color="#DC2626" />
                      <span style={{ fontSize: 10, fontWeight: 700, color: "#DC2626" }}>BLACKLISTED</span>
                    </div>
                  )}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, marginBottom: 10 }}>
                  {[{ label: "Make", value: vehicle.make }, { label: "Color", value: vehicle.color }, { label: "Type", value: vehicle.type }].map(f => (
                    <div key={f.label}>
                      <div style={{ fontSize: 9, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 1 }}>{f.label}</div>
                      <div style={{ fontSize: 11, fontWeight: 600, color: "#0C1829" }}>{f.value}</div>
                    </div>
                  ))}
                </div>

                {/* Route stats */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
                  {[
                    { icon: Clock, label: "First", value: vehicle.firstSeen },
                    { icon: Clock, label: "Last", value: vehicle.lastSeen },
                    { icon: Route, label: "Distance", value: vehicle.totalDistance ?? "—" },
                    { icon: Gauge, label: "Avg Speed", value: vehicle.avgSpeed ? `${vehicle.avgSpeed} km/h` : "—" },
                  ].map(s => {
                    const Icon = s.icon;
                    return (
                      <div key={s.label} style={{ background: "#F4F5F7", borderRadius: 5, padding: "6px 8px" }}>
                        <div style={{ fontSize: 9, color: "#8C96AA", marginBottom: 2 }}>{s.label}</div>
                        <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color: "#0C1829" }}>{s.value}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Anomaly flags */}
              {vehicle && ANOMALY_FLAGS[vehicle.plate] && (
                <div style={{ padding: "10px 14px", borderBottom: "1px solid #F0F1F5" }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "#DC2626", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.06em", display: "flex", alignItems: "center", gap: 5 }}>
                    <AlertTriangle size={10} />
                    {ANOMALY_FLAGS[vehicle.plate].length} Anomaly Flag{ANOMALY_FLAGS[vehicle.plate].length > 1 ? "s" : ""}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {ANOMALY_FLAGS[vehicle.plate].map((f, i) => (
                      <div key={i} style={{
                        background: f.severity === "HIGH" ? "#FEF2F2" : f.severity === "MEDIUM" ? "#FFFBEB" : "#F4F5F7",
                        border: `1px solid ${f.severity === "HIGH" ? "#FECACA" : f.severity === "MEDIUM" ? "#FDE68A" : "#E0E3EA"}`,
                        borderRadius: 7, padding: "9px 11px",
                      }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                          <Zap size={10} color={f.severity === "HIGH" ? "#DC2626" : f.severity === "MEDIUM" ? "#B45309" : "#8C96AA"} />
                          <span style={{ fontSize: 11, fontWeight: 700, color: f.severity === "HIGH" ? "#DC2626" : f.severity === "MEDIUM" ? "#B45309" : "#5C6880" }}>{f.label}</span>
                        </div>
                        <p style={{ fontSize: 10, color: "#5C6880", margin: 0, lineHeight: 1.5 }}>{f.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Hop cards */}
              <div style={{ padding: "10px 14px" }}>
                <div style={{ fontSize: 10, fontWeight: 600, color: "#8C96AA", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.06em", display: "flex", alignItems: "center", gap: 5 }}>
                  <MapPin size={10} />
                  {trajectoryHops.length} Hops · Click to highlight on map · Expand for evidence
                </div>
                {trajectoryHops.map((hop, i) => (
                  <div key={i} className="fade-in" style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}>
                    <HopCard
                      hop={hop}
                      index={i}
                      camera={getCameraById(hop.cameraId)}
                      isSelected={selectedHop === i}
                      onClick={() => setSelectedHop(selectedHop === i ? null : i)}
                      cropUrl={CROP_IMAGES[i % CROP_IMAGES.length]}
                    />
                  </div>
                ))}
              </div>

              {/* Co-sighted vehicles */}
              {vehicle && CO_SIGHTED[vehicle.plate] && (
                <div style={{ padding: "10px 14px", borderTop: "1px solid #F0F1F5" }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "#5C6880", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.06em", display: "flex", alignItems: "center", gap: 5 }}>
                    <Users size={10} />
                    Co-Sighted Vehicles
                  </div>
                  <div style={{ fontSize: 10, color: "#8C96AA", marginBottom: 8, lineHeight: 1.5 }}>
                    Other plates detected at the same camera within a short time window of this vehicle.
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                    {CO_SIGHTED[vehicle.plate].map((cs, i) => (
                      <div key={i} style={{
                        display: "flex", alignItems: "center", gap: 10,
                        background: "#F8F9FB", border: "1px solid #E0E3EA", borderRadius: 6, padding: "8px 10px",
                      }}>
                        <Eye size={11} color="#8C96AA" />
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 700, color: "#0C1829", flex: 1 }}>{cs.plate}</span>
                        <span style={{ fontSize: 10, color: "#8C96AA" }}>{cs.type}</span>
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "#5C6880" }}>{cs.camera}</span>
                        <span style={{ fontSize: 9, color: "#8C96AA", background: "#F4F5F7", borderRadius: 3, padding: "1px 5px" }}>{cs.timeDelta}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Empty state */}
          {!vehicle && !searching && !notFound && (
            <div style={{ padding: "32px 18px", textAlign: "center" }}>
              <div style={{ width: 44, height: 44, borderRadius: 10, background: "#F4F5F7", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
                <Search size={20} color="#C8CDD9" />
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#5C6880", marginBottom: 5 }}>Enter a plate number</div>
              <div style={{ fontSize: 11, color: "#8C96AA", lineHeight: 1.6, marginBottom: 14 }}>
                Search by vehicle registration to reconstruct its complete city-wide trajectory.
              </div>
              <div style={{ fontSize: 10, color: "#8C96AA", marginBottom: 7 }}>Demo plates:</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5, justifyContent: "center" }}>
                {["GJ01MF4821", "DL8CAF0012", "22BH1234AB", "TN10AZ5521"].map(p => {
                  const v = VEHICLES.find(vv => vv.plate === p);
                  return (
                    <button key={p} onClick={() => { setQuery(p); handleSearch(p); }} style={{
                      fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700,
                      color: v?.blacklisted ? "#DC2626" : "#2455E8",
                      background: v?.blacklisted ? "#FEF2F2" : "#EEF2FD",
                      border: `1px solid ${v?.blacklisted ? "#FECACA" : "#C7D4F8"}`,
                      borderRadius: 5, padding: "4px 9px", cursor: "pointer",
                    }}>
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Real Leaflet map */}
      <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
        <LeafletMap
          mode="trajectory"
          selectedPlate={vehicle?.plate}
          trajectoryHops={trajectoryHops}
          highlightCameraId={highlightId}
          vehicleInfo={vehicle ? { make: vehicle.make, color: vehicle.color, blacklisted: vehicle.blacklisted } : null}
        />

        {/* No trajectory overlay */}
        {!vehicle && !searching && (
          <div style={{
            position: "absolute", inset: 0, zIndex: 400,
            display: "flex", alignItems: "center", justifyContent: "center",
            background: "rgba(244,245,247,0.5)", pointerEvents: "none",
          }}>
            <div style={{ background: "rgba(255,255,255,0.9)", border: "1px solid #E0E3EA", borderRadius: 10, padding: "16px 24px", textAlign: "center" }}>
              <div style={{ fontSize: 13, color: "#5C6880" }}>Search a plate to visualise its trajectory on the map</div>
            </div>
          </div>
        )}

        {/* Trajectory info card */}
        {vehicle && (
          <div style={{
            position: "absolute", top: 12, right: 12, zIndex: 500,
            background: "rgba(255,255,255,0.97)", border: "1px solid #E0E3EA",
            borderRadius: 10, padding: "12px 16px",
            boxShadow: "0 4px 20px rgba(12,24,41,0.07)", minWidth: 200,
          }}>
            <div style={{ fontSize: 9, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 3 }}>Active Trajectory</div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 16, fontWeight: 800, color: vehicle.blacklisted ? "#DC2626" : "#0C1829", letterSpacing: "0.06em" }}>
              {vehicle.plate}
            </div>
            {vehicle.blacklisted && <div style={{ fontSize: 10, fontWeight: 700, color: "#DC2626", marginBottom: 2 }}>⚠ BLACKLISTED VEHICLE</div>}
            <div style={{ fontSize: 11, color: "#5C6880", marginBottom: 8 }}>{vehicle.make} · {vehicle.color}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <div style={{ fontSize: 10, color: "#5C6880", display: "flex", gap: 6, alignItems: "center" }}>
                <div style={{ width: 20, height: 2.5, background: "#2455E8", borderRadius: 2 }} />
                {trajectoryHops.length} camera hops
              </div>
              <div style={{ fontSize: 10, color: "#5C6880" }}>⏱ {vehicle.firstSeen} → {vehicle.lastSeen}</div>
              {vehicle.totalDistance && <div style={{ fontSize: 10, color: "#5C6880" }}>📍 {vehicle.totalDistance} · avg {vehicle.avgSpeed} km/h</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
