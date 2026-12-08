import { useState, useMemo } from "react";
import { INITIAL_ALERTS, CAMERAS, type AlertItem } from "../data/mock";
import {
  AlertTriangle,
  CheckCircle,
  X,
  Clock,
  Shield,
  Gauge,
  MapPin,
  Eye,
  Navigation,
  Search,
  CheckCheck,
  Copy,
  Download,
  RotateCcw,
  Check,
  Activity,
  Layers,
  ChevronRight,
  ShieldAlert,
  SlidersHorizontal,
} from "lucide-react";

type FilterType = "ALL" | "BLACKLIST" | "SPEED" | "LOITER" | "ZONE" | "ANOMALY";
type FilterStatus = "ALL" | "ACTIVE" | "RESOLVED";
type FilterSeverity = "ALL" | "HIGH" | "MEDIUM" | "LOW";

const TYPE_CONFIG: Record<
  string,
  { label: string; icon: any; color: string; bg: string; border: string }
> = {
  BLACKLIST: {
    label: "Blacklist Hit",
    icon: Shield,
    color: "#DC2626",
    bg: "#FEF2F2",
    border: "#FECACA",
  },
  SPEED: {
    label: "Speed Violation",
    icon: Gauge,
    color: "#B45309",
    bg: "#FFFBEB",
    border: "#FDE68A",
  },
  LOITER: {
    label: "Loitering",
    icon: RotateCcw,
    color: "#6D28D9",
    bg: "#F5F3FF",
    border: "#DDD6FE",
  },
  ZONE: {
    label: "Zone Intrusion",
    icon: Eye,
    color: "#0369A1",
    bg: "#F0F9FF",
    border: "#BAE6FD",
  },
  ANOMALY: {
    label: "Anomaly",
    icon: AlertTriangle,
    color: "#475569",
    bg: "#F1F5F9",
    border: "#CBD5E1",
  },
};

const SEVERITY_CONFIG: Record<
  string,
  { color: string; bg: string; border: string }
> = {
  HIGH: { color: "#DC2626", bg: "#FEF2F2", border: "#FECACA" },
  MEDIUM: { color: "#B45309", bg: "#FFFBEB", border: "#FDE68A" },
  LOW: { color: "#15803D", bg: "#F0FDF4", border: "#BBF7D0" },
};

interface AlertsProps {
  alerts?: AlertItem[];
  onResolve?: (id: string) => void;
  onTrackVehicle?: (plate: string) => void;
}

export default function Alerts({ alerts: externalAlerts, onResolve, onTrackVehicle }: AlertsProps) {
  const [localAlerts, setLocalAlerts] = useState<AlertItem[]>(INITIAL_ALERTS);
  const alerts = externalAlerts ?? localAlerts;

  const [filterType, setFilterType] = useState<FilterType>("ALL");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("ALL");
  const [filterSeverity, setFilterSeverity] = useState<FilterSeverity>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selected, setSelected] = useState<AlertItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const resolve = (id: string) => {
    if (onResolve) {
      onResolve(id);
    } else {
      setLocalAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, resolved: true } : a)));
    }
    if (selected?.id === id) {
      setSelected((prev) => (prev ? { ...prev, resolved: true } : null));
    }
    showToast(`Incident #${id} marked as resolved.`);
  };

  const resolveAllFiltered = () => {
    const unacknowledged = filtered.filter((a) => !a.resolved);
    if (unacknowledged.length === 0) return;
    unacknowledged.forEach((a) => {
      if (onResolve) onResolve(a.id);
    });
    setLocalAlerts((prev) =>
      prev.map((a) => (filtered.some((f) => f.id === a.id) ? { ...a, resolved: true } : a))
    );
    if (selected && filtered.some((f) => f.id === selected.id)) {
      setSelected((prev) => (prev ? { ...prev, resolved: true } : null));
    }
    showToast(`${unacknowledged.length} alert(s) resolved.`);
  };

  const exportAlerts = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(filtered, null, 2));
    const dl = document.createElement("a");
    dl.setAttribute("href", dataStr);
    dl.setAttribute("download", `alerts_export_${Date.now()}.json`);
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
    showToast("Alerts exported to JSON.");
  };

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (filterType !== "ALL" && a.type !== filterType) return false;
      if (filterStatus === "ACTIVE" && a.resolved) return false;
      if (filterStatus === "RESOLVED" && !a.resolved) return false;
      if (filterSeverity !== "ALL" && a.severity !== filterSeverity) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchPlate = a.plate.toLowerCase().includes(q);
        const matchCam = a.cameraName.toLowerCase().includes(q);
        const matchId = a.id.toLowerCase().includes(q);
        const matchDetails = a.details.toLowerCase().includes(q);
        if (!matchPlate && !matchCam && !matchId && !matchDetails) return false;
      }
      return true;
    });
  }, [alerts, filterType, filterStatus, filterSeverity, searchQuery]);

  const activeCount = alerts.filter((a) => !a.resolved).length;
  const highCount = alerts.filter((a) => !a.resolved && a.severity === "HIGH").length;

  const typeBreakdown = [
    { type: "BLACKLIST", label: "Blacklist Hit", icon: Shield, color: "#DC2626", bg: "#FEF2F2", border: "#FECACA" },
    { type: "SPEED", label: "Speed Violation", icon: Gauge, color: "#B45309", bg: "#FFFBEB", border: "#FDE68A" },
    { type: "LOITER", label: "Loitering", icon: RotateCcw, color: "#6D28D9", bg: "#F5F3FF", border: "#DDD6FE" },
    { type: "ZONE", label: "Zone Intrusion", icon: Eye, color: "#0369A1", bg: "#F0F9FF", border: "#BAE6FD" },
    { type: "ANOMALY", label: "Anomaly", icon: AlertTriangle, color: "#475569", bg: "#F1F5F9", border: "#CBD5E1" },
  ];

  // Downstream intercept recommendation for selected incident
  const downstreamCam = useMemo(() => {
    if (!selected) return null;
    const currentCam = CAMERAS.find((c) => c.id === selected.cameraId || c.name === selected.cameraName);
    if (!currentCam) return CAMERAS[0];
    const others = CAMERAS.filter((c) => c.id !== currentCam.id);
    return others[Math.floor(Math.abs(currentCam.lat * 1000) % others.length)];
  }, [selected]);

  return (
    <div style={{ flex: 1, display: "flex", overflow: "hidden", background: "#F4F5F7", position: "relative" }}>
      {/* Toast Feedback */}
      {toastMessage && (
        <div
          style={{
            position: "absolute",
            top: 14,
            right: 24,
            zIndex: 100,
            background: "#0C1829",
            color: "#fff",
            padding: "8px 16px",
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: 8,
            boxShadow: "0 4px 14px rgba(0,0,0,0.15)",
          }}
        >
          <CheckCircle size={13} color="#22C55E" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Panel */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* ========================================================================= */}
        {/* 1. TOP STATS STRIP (KPI TILES)                                            */}
        {/* ========================================================================= */}
        <div
          style={{
            background: "#fff",
            borderBottom: "1px solid #E0E3EA",
            padding: "12px 24px",
            display: "grid",
            gridTemplateColumns: "repeat(5, 1fr)",
            gap: 12,
          }}
        >
          {typeBreakdown.map((tb) => {
            const count = alerts.filter((a) => a.type === tb.type).length;
            const active = alerts.filter((a) => a.type === tb.type && !a.resolved).length;
            const isSelected = filterType === tb.type;
            const Icon = tb.icon;

            return (
              <div
                key={tb.type}
                onClick={() => setFilterType(isSelected ? "ALL" : (tb.type as FilterType))}
                style={{
                  background: isSelected ? tb.bg : "#fff",
                  border: `1.5px solid ${isSelected ? tb.color : "#E0E3EA"}`,
                  borderRadius: 8,
                  padding: "10px 14px",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  boxShadow: isSelected ? "0 2px 6px rgba(0,0,0,0.04)" : "none",
                  userSelect: "none",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <div
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 5,
                        background: tb.bg,
                        border: `1px solid ${tb.border}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Icon size={12} color={tb.color} />
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: isSelected ? tb.color : "#5C6880",
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                      }}
                    >
                      {tb.label}
                    </span>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: 22,
                      fontWeight: 800,
                      color: isSelected ? tb.color : "#0C1829",
                      lineHeight: 1,
                    }}
                  >
                    {count}
                  </span>
                  {active > 0 ? (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: tb.color,
                        background: tb.bg,
                        border: `1px solid ${tb.border}`,
                        borderRadius: 4,
                        padding: "2px 6px",
                      }}
                    >
                      {active} active
                    </span>
                  ) : (
                    <span style={{ fontSize: 10, color: "#15803D", fontWeight: 600 }}>0 active</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* ========================================================================= */}
        {/* 2. HEADER STRIP (FILTERS & ACTIONS)                                       */}
        {/* ========================================================================= */}
        <div
          style={{
            background: "#fff",
            borderBottom: "1px solid #E0E3EA",
            padding: "14px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
          }}
        >
          {/* Left Title & Status */}
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829" }}>Alert Console</div>
              <div style={{ fontSize: 11, color: "#8C96AA" }}>
                {activeCount} unresolved · {alerts.length} total today
              </div>
            </div>

            {highCount > 0 && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  background: "#FEF2F2",
                  border: "1px solid #FECACA",
                  borderRadius: 6,
                  padding: "4px 10px",
                }}
              >
                <AlertTriangle size={12} color="#DC2626" />
                <span style={{ fontSize: 11, fontWeight: 700, color: "#DC2626" }}>
                  {highCount} high-severity
                </span>
              </div>
            )}
          </div>

          {/* Center Search Input */}
          <div style={{ position: "relative", width: 280 }}>
            <Search size={13} color="#8C96AA" style={{ position: "absolute", left: 10, top: 9 }} />
            <input
              type="text"
              placeholder="Search plate, camera, keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: "100%",
                padding: "6px 26px 6px 30px",
                fontSize: 12,
                border: "1px solid #E0E3EA",
                borderRadius: 6,
                background: "#F8F9FB",
                color: "#0C1829",
                outline: "none",
                fontFamily: "var(--font-mono)",
              }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                style={{
                  position: "absolute",
                  right: 8,
                  top: 7,
                  border: "none",
                  background: "none",
                  cursor: "pointer",
                  padding: 0,
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <X size={12} color="#8C96AA" />
              </button>
            )}
          </div>

          {/* Right Filters & Tools */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {/* Status filter */}
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
              style={{
                padding: "6px 10px",
                fontSize: 12,
                fontWeight: 500,
                border: "1px solid #E0E3EA",
                borderRadius: 6,
                background: "#fff",
                color: "#0C1829",
                cursor: "pointer",
                outline: "none",
              }}
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active Only</option>
              <option value="RESOLVED">Resolved Only</option>
            </select>

            {/* Type filter */}
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as FilterType)}
              style={{
                padding: "6px 10px",
                fontSize: 12,
                fontWeight: 500,
                border: "1px solid #E0E3EA",
                borderRadius: 6,
                background: "#fff",
                color: "#0C1829",
                cursor: "pointer",
                outline: "none",
              }}
            >
              <option value="ALL">All Types</option>
              {Object.entries(TYPE_CONFIG).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>

            {/* Severity filter */}
            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value as FilterSeverity)}
              style={{
                padding: "6px 10px",
                fontSize: 12,
                fontWeight: 500,
                border: "1px solid #E0E3EA",
                borderRadius: 6,
                background: "#fff",
                color: "#0C1829",
                cursor: "pointer",
                outline: "none",
              }}
            >
              <option value="ALL">All Severity</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>

            {/* Bulk Resolve Action */}
            {filtered.some((a) => !a.resolved) && (
              <button
                onClick={resolveAllFiltered}
                style={{
                  padding: "6px 11px",
                  fontSize: 11,
                  fontWeight: 600,
                  background: "#0C1829",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  whiteSpace: "nowrap",
                }}
              >
                <CheckCheck size={12} color="#22C55E" />
                <span>Resolve All</span>
              </button>
            )}

            {/* Export JSON Button */}
            <button
              onClick={exportAlerts}
              title="Export Alert Log"
              style={{
                padding: "6px 9px",
                border: "1px solid #E0E3EA",
                borderRadius: 6,
                background: "#fff",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                color: "#5C6880",
              }}
            >
              <Download size={13} />
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 3. ALERT LIST                                                             */}
        {/* ========================================================================= */}
        <div style={{ flex: 1, overflowY: "auto", padding: "16px 24px" }}>
          {filtered.length === 0 ? (
            <div style={{ textAlign: "center", padding: "60px 0" }}>
              <CheckCircle size={36} color="#BBF7D0" style={{ marginBottom: 12 }} />
              <div style={{ fontSize: 14, fontWeight: 600, color: "#5C6880" }}>No alerts match your filters</div>
              {(filterType !== "ALL" || filterStatus !== "ALL" || filterSeverity !== "ALL" || searchQuery) && (
                <button
                  onClick={() => {
                    setFilterType("ALL");
                    setFilterStatus("ALL");
                    setFilterSeverity("ALL");
                    setSearchQuery("");
                  }}
                  style={{
                    marginTop: 10,
                    padding: "5px 12px",
                    background: "#EEF2FD",
                    color: "#2455E8",
                    border: "1px solid #C7D5FB",
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {filtered.map((alert) => {
                const typeCfg = TYPE_CONFIG[alert.type] || TYPE_CONFIG.ANOMALY;
                const sevCfg = SEVERITY_CONFIG[alert.severity] || SEVERITY_CONFIG.LOW;
                const isSelected = selected?.id === alert.id;
                const Icon = typeCfg.icon;

                return (
                  <div
                    key={alert.id}
                    onClick={() => setSelected(isSelected ? null : alert)}
                    style={{
                      background: isSelected ? "#F8FAFF" : "#fff",
                      border: `1px solid ${isSelected ? "#2455E8" : "#E0E3EA"}`,
                      borderRadius: 8,
                      padding: "12px 16px",
                      cursor: "pointer",
                      opacity: alert.resolved ? 0.68 : 1,
                      display: "grid",
                      gridTemplateColumns: "auto 1fr auto auto auto",
                      alignItems: "center",
                      gap: 14,
                      transition: "all 0.12s",
                      boxShadow: isSelected ? "0 2px 8px rgba(36,85,232,0.08)" : "none",
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.background = "#F8F9FB";
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.background = "#fff";
                    }}
                  >
                    {/* Severity indicator */}
                    <div
                      style={{
                        width: 4,
                        height: 38,
                        borderRadius: 2,
                        background: alert.resolved ? "#E0E3EA" : sevCfg.color,
                      }}
                    />

                    {/* Content */}
                    <div>
                      {/* Top Tag Row */}
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            color: alert.resolved ? "#8C96AA" : typeCfg.color,
                            background: alert.resolved ? "#F4F5F7" : typeCfg.bg,
                            border: `1px solid ${alert.resolved ? "#E0E3EA" : typeCfg.border}`,
                            borderRadius: 4,
                            padding: "2px 7px",
                            textTransform: "uppercase",
                            letterSpacing: "0.04em",
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          <Icon size={10} />
                          {typeCfg.label}
                        </span>

                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 600,
                            color: alert.resolved ? "#8C96AA" : sevCfg.color,
                            textTransform: "uppercase",
                            letterSpacing: "0.04em",
                          }}
                        >
                          {alert.severity}
                        </span>

                        {alert.resolved ? (
                          <span
                            style={{
                              fontSize: 10,
                              color: "#15803D",
                              fontWeight: 600,
                              display: "flex",
                              alignItems: "center",
                              gap: 3,
                            }}
                          >
                            <CheckCircle size={9} />
                            Resolved
                          </span>
                        ) : (
                          <span
                            style={{
                              fontSize: 10,
                              color: "#DC2626",
                              fontWeight: 600,
                              display: "flex",
                              alignItems: "center",
                              gap: 3,
                            }}
                          >
                            <span
                              style={{
                                width: 5,
                                height: 5,
                                borderRadius: "50%",
                                background: "#DC2626",
                                display: "inline-block",
                              }}
                            />
                            Active
                          </span>
                        )}
                      </div>

                      {/* Plate and Camera Row */}
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        {/* HSRP Plate Badge */}
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            background: "#fff",
                            border: "1.5px solid #0C1829",
                            borderRadius: 4,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              background: "#003399",
                              padding: "2px 4px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <span style={{ fontSize: 7, fontWeight: 900, color: "#fff", letterSpacing: 0.5 }}>IND</span>
                          </div>
                          <span
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: 13,
                              fontWeight: 800,
                              color: "#0C1829",
                              letterSpacing: "0.05em",
                              padding: "1px 7px",
                            }}
                          >
                            {alert.plate}
                          </span>
                        </div>

                        <span style={{ fontSize: 12, color: "#5C6880" }}>
                          at <strong style={{ color: "#0C1829" }}>{alert.cameraName}</strong>
                        </span>

                        <span
                          style={{
                            fontSize: 11,
                            color: "#8C96AA",
                            maxWidth: 340,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          · {alert.details}
                        </span>
                      </div>
                    </div>

                    {/* Timestamp */}
                    <div style={{ display: "flex", alignItems: "center", gap: 4, color: "#8C96AA" }}>
                      <Clock size={10} />
                      <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", fontWeight: 500 }}>
                        {alert.timestamp}
                      </span>
                    </div>

                    {/* Alert ID */}
                    <div
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 10,
                        color: "#8C96AA",
                        background: "#F8F9FB",
                        border: "1px solid #E0E3EA",
                        padding: "2px 6px",
                        borderRadius: 4,
                      }}
                    >
                      {alert.id}
                    </div>

                    {/* Actions */}
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      {onTrackVehicle && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onTrackVehicle(alert.plate);
                          }}
                          style={{
                            padding: "5px 10px",
                            fontSize: 11,
                            fontWeight: 600,
                            background: "#EEF2FD",
                            color: "#2455E8",
                            border: "1px solid #C7D5FB",
                            borderRadius: 5,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                            transition: "all 0.12s",
                          }}
                        >
                          <Navigation size={10} />
                          Track
                        </button>
                      )}

                      {!alert.resolved && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            resolve(alert.id);
                          }}
                          style={{
                            padding: "5px 12px",
                            fontSize: 11,
                            fontWeight: 600,
                            background: "#F0FDF4",
                            color: "#15803D",
                            border: "1px solid #BBF7D0",
                            borderRadius: 5,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                            transition: "all 0.12s",
                          }}
                        >
                          Resolve
                        </button>
                      )}

                      {alert.resolved && <div style={{ width: 66 }} />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. DETAIL INSPECTION PANEL (RIGHT DRAWER)                                 */}
      {/* ========================================================================= */}
      {selected && (
        <div
          style={{
            width: 360,
            borderLeft: "1px solid #E0E3EA",
            background: "#fff",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            boxShadow: "-2px 0 12px rgba(0,0,0,0.03)",
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "14px 18px",
              borderBottom: "1px solid #E0E3EA",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "#F8F9FB",
            }}
          >
            <div>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#0C1829" }}>Alert Forensic Detail</span>
              <div style={{ fontSize: 10, color: "#8C96AA", fontFamily: "var(--font-mono)" }}>
                ID: {selected.id} · {selected.timestamp}
              </div>
            </div>
            <button
              onClick={() => setSelected(null)}
              style={{
                border: "1px solid #E0E3EA",
                background: "#fff",
                borderRadius: 5,
                padding: "3px 6px",
                cursor: "pointer",
                color: "#8C96AA",
                display: "flex",
                alignItems: "center",
              }}
            >
              <X size={13} />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "16px 18px", display: "flex", flexDirection: "column", gap: 14 }}>
            {/* Status badge */}
            <div
              style={{
                background: selected.resolved ? "#F0FDF4" : SEVERITY_CONFIG[selected.severity].bg,
                border: `1px solid ${selected.resolved ? "#BBF7D0" : SEVERITY_CONFIG[selected.severity].border}`,
                borderRadius: 8,
                padding: "12px",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              {selected.resolved ? (
                <CheckCircle size={16} color="#15803D" />
              ) : (
                <AlertTriangle size={16} color={SEVERITY_CONFIG[selected.severity].color} />
              )}
              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: selected.resolved ? "#15803D" : SEVERITY_CONFIG[selected.severity].color,
                  }}
                >
                  {selected.resolved ? "Resolved Incident" : `${selected.severity} Severity Threat`}
                </div>
                <div style={{ fontSize: 11, color: "#5C6880" }}>{TYPE_CONFIG[selected.type]?.label}</div>
              </div>
            </div>

            {/* Embossed HSRP Plate Display */}
            <div>
              <div style={{ fontSize: 10, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 5, fontWeight: 600 }}>
                Vehicle Plate (HSRP Standard)
              </div>
              <div
                style={{
                  background: "#F8FAFC",
                  border: "2px solid #0F172A",
                  borderRadius: 6,
                  padding: "8px 12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    style={{
                      background: "#003399",
                      borderRadius: 3,
                      padding: "3px 5px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <div style={{ width: 8, height: 8, borderRadius: "50%", border: "1px solid #FBBF24", marginBottom: 1 }} />
                    <span style={{ fontSize: 7, fontWeight: 900, color: "#fff", letterSpacing: 0.5 }}>IND</span>
                  </div>

                  <div
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 2,
                      background: "linear-gradient(135deg, #CBD5E1, #94A3B8)",
                      border: "0.5px solid #64748B",
                    }}
                  />

                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: 20,
                      fontWeight: 800,
                      color: "#0C1829",
                      letterSpacing: "0.1em",
                    }}
                  >
                    {selected.plate}
                  </span>
                </div>

                <span style={{ fontSize: 8, color: "#94A3B8", fontWeight: 600 }}>CMVR 1989</span>
              </div>
            </div>

            {/* Telemetry fields */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {[
                { label: "Camera", value: selected.cameraName },
                { label: "Camera ID", value: selected.cameraId, mono: true },
                { label: "Timestamp", value: selected.timestamp, mono: true },
                { label: "Severity", value: selected.severity },
              ].map((f) => (
                <div
                  key={f.label}
                  style={{
                    background: "#F8F9FB",
                    border: "1px solid #E0E3EA",
                    borderRadius: 6,
                    padding: "8px 10px",
                  }}
                >
                  <div style={{ fontSize: 9, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    {f.label}
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: "#0C1829",
                      marginTop: 2,
                      fontFamily: f.mono ? "var(--font-mono)" : "var(--font-sans)",
                      truncate: true,
                    }}
                  >
                    {f.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Incident Details Summary */}
            <div>
              <div style={{ fontSize: 10, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 5, fontWeight: 600 }}>
                Incident Description & Context
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "#5C6880",
                  lineHeight: 1.6,
                  background: "#F8F9FB",
                  border: "1px solid #E0E3EA",
                  borderRadius: 6,
                  padding: "10px 12px",
                }}
              >
                {selected.details}
              </div>
            </div>

            {/* Downstream Intercept Gantry Recommendation */}
            {downstreamCam && (
              <div style={{ background: "#EEF2FD", border: "1px solid #C7D5FB", borderRadius: 8, padding: "10px 12px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: "#2455E8", textTransform: "uppercase" }}>
                    Predicted Downstream Intercept
                  </span>
                  <Navigation size={11} color="#2455E8" />
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#0C1829" }}>{downstreamCam.name}</div>
                <div style={{ fontSize: 11, color: "#5C6880", marginTop: 2 }}>
                  Heading: {downstreamCam.road} · ETA: ~2.5 mins
                </div>
              </div>
            )}

            {/* Standard Operating Procedure (SOP) Notice */}
            <div style={{ background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, padding: "10px 12px" }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#B45309", textTransform: "uppercase", marginBottom: 4 }}>
                SOP Protocol Directive
              </div>
              <div style={{ fontSize: 11, color: "#92400E", lineHeight: 1.5 }}>
                {selected.type === "BLACKLIST" && "Verify OCR read against RTO national registry and alert nearest PCR intercept unit."}
                {selected.type === "SPEED" && "Log automated e-Challan section violation and notify downstream toll barrier."}
                {selected.type === "LOITER" && "Dispatch field patrol unit for physical perimeter checkpoint verification."}
                {selected.type === "ZONE" && "Issue restriction notice and reroute commercial traffic to Outer Ring Road."}
                {selected.type === "ANOMALY" && "Flag for forensic optical review to detect possible counterfeit plate cloning."}
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: "auto", paddingTop: 8 }}>
              {onTrackVehicle && (
                <button
                  onClick={() => onTrackVehicle(selected.plate)}
                  style={{
                    width: "100%",
                    padding: "10px",
                    background: "#2455E8",
                    color: "#fff",
                    border: "none",
                    borderRadius: 7,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  <Navigation size={13} />
                  Track Vehicle Trajectory
                </button>
              )}

              {!selected.resolved && (
                <button
                  onClick={() => resolve(selected.id)}
                  style={{
                    width: "100%",
                    padding: "9px",
                    background: "#15803D",
                    color: "#fff",
                    border: "none",
                    borderRadius: 7,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  <CheckCircle size={13} />
                  Mark Resolved
                </button>
              )}

              <button
                onClick={() => {
                  navigator.clipboard.writeText(
                    `[INCIDENT ${selected.id}] Plate: ${selected.plate} | Camera: ${selected.cameraName} | Details: ${selected.details}`
                  );
                  showToast("Incident summary copied to clipboard.");
                }}
                style={{
                  width: "100%",
                  padding: "7px",
                  background: "#F4F5F7",
                  color: "#5C6880",
                  border: "1px solid #E0E3EA",
                  borderRadius: 6,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <Copy size={11} />
                Copy Incident Summary
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
