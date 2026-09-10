import { useState } from "react";
import { INITIAL_ALERTS, type AlertItem } from "../data/mock";
import { AlertTriangle, CheckCircle, Filter, ChevronDown, X, Clock, TrendingUp, Shield, Gauge, MapPin, Eye, Navigation } from "lucide-react";

type FilterType = "ALL" | "BLACKLIST" | "SPEED" | "LOITER" | "ZONE" | "ANOMALY";
type FilterStatus = "ALL" | "ACTIVE" | "RESOLVED";
type FilterSeverity = "ALL" | "HIGH" | "MEDIUM" | "LOW";

const TYPE_LABELS: Record<string, string> = {
  BLACKLIST: "Blacklist Hit",
  SPEED: "Speed Violation",
  LOITER: "Loitering",
  ZONE: "Zone Intrusion",
  ANOMALY: "Anomaly",
};

const SEVERITY_COLOR: Record<string, string> = {
  HIGH: "#DC2626", MEDIUM: "#B45309", LOW: "#15803D"
};
const SEVERITY_BG: Record<string, string> = {
  HIGH: "#FEF2F2", MEDIUM: "#FFFBEB", LOW: "#F0FDF4"
};
const SEVERITY_BORDER: Record<string, string> = {
  HIGH: "#FECACA", MEDIUM: "#FDE68A", LOW: "#BBF7D0"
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
  const [selected, setSelected] = useState<AlertItem | null>(null);

  const resolve = (id: string) => {
    if (onResolve) {
      onResolve(id);
    } else {
      setLocalAlerts(prev => prev.map(a => a.id === id ? { ...a, resolved: true } : a));
    }
    if (selected?.id === id) setSelected(prev => prev ? { ...prev, resolved: true } : null);
  };

  const filtered = alerts.filter(a => {
    if (filterType !== "ALL" && a.type !== filterType) return false;
    if (filterStatus === "ACTIVE" && a.resolved) return false;
    if (filterStatus === "RESOLVED" && !a.resolved) return false;
    if (filterSeverity !== "ALL" && a.severity !== filterSeverity) return false;
    return true;
  });

  const activeCount = alerts.filter(a => !a.resolved).length;
  const highCount = alerts.filter(a => !a.resolved && a.severity === "HIGH").length;

  const typeBreakdown = [
    { type: "BLACKLIST", label: "Blacklist Hit", icon: Shield, color: "#DC2626", bg: "#FEF2F2", border: "#FECACA" },
    { type: "SPEED", label: "Speed Violation", icon: Gauge, color: "#B45309", bg: "#FFFBEB", border: "#FDE68A" },
    { type: "LOITER", label: "Loitering", icon: MapPin, color: "#6D28D9", bg: "#F5F3FF", border: "#DDD6FE" },
    { type: "ZONE", label: "Zone Intrusion", icon: Eye, color: "#0369A1", bg: "#F0F9FF", border: "#BAE6FD" },
    { type: "ANOMALY", label: "Anomaly", icon: AlertTriangle, color: "#8C96AA", bg: "#F4F5F7", border: "#E0E3EA" },
  ];

  return (
    <div style={{ flex: 1, display: "flex", overflow: "hidden", background: "#F4F5F7" }}>
      {/* Main panel */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Stats strip */}
        <div style={{ background: "#fff", borderBottom: "1px solid #E0E3EA", padding: "12px 24px", display: "flex", gap: 10 }}>
          {typeBreakdown.map(tb => {
            const count = alerts.filter(a => a.type === tb.type).length;
            const active = alerts.filter(a => a.type === tb.type && !a.resolved).length;
            const Icon = tb.icon;
            return (
              <div
                key={tb.type}
                onClick={() => setFilterType(filterType === tb.type ? "ALL" : tb.type as FilterType)}
                style={{
                  flex: 1, background: filterType === tb.type ? tb.bg : "#F8F9FB",
                  border: `1px solid ${filterType === tb.type ? tb.border : "#E0E3EA"}`,
                  borderRadius: 8, padding: "10px 12px", cursor: "pointer",
                  transition: "all 0.15s",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 5 }}>
                  <Icon size={12} color={filterType === tb.type ? tb.color : "#8C96AA"} />
                  <span style={{ fontSize: 10, fontWeight: 700, color: filterType === tb.type ? tb.color : "#8C96AA", textTransform: "uppercase", letterSpacing: "0.05em" }}>{tb.label}</span>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 5 }}>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: 20, fontWeight: 800, color: filterType === tb.type ? tb.color : "#0C1829" }}>{count}</span>
                  {active > 0 && <span style={{ fontSize: 10, fontWeight: 600, color: tb.color, background: tb.bg, border: `1px solid ${tb.border}`, borderRadius: 3, padding: "1px 4px" }}>{active} active</span>}
                </div>
              </div>
            );
          })}
        </div>

        {/* Header strip */}
        <div style={{
          background: "#fff", borderBottom: "1px solid #E0E3EA",
          padding: "16px 24px",
          display: "flex", alignItems: "center", justifyContent: "space-between",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829" }}>Alert Console</div>
              <div style={{ fontSize: 11, color: "#8C96AA" }}>{activeCount} unresolved · {alerts.length} total today</div>
            </div>
            {highCount > 0 && (
              <div style={{
                display: "flex", alignItems: "center", gap: 6,
                background: "#FEF2F2", border: "1px solid #FECACA",
                borderRadius: 6, padding: "5px 12px",
              }}>
                <AlertTriangle size={12} color="#DC2626" />
                <span style={{ fontSize: 12, fontWeight: 700, color: "#DC2626" }}>
                  {highCount} high-severity
                </span>
              </div>
            )}
          </div>

          {/* Filters */}
          <div style={{ display: "flex", gap: 8 }}>
            {/* Status filter */}
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value as FilterStatus)}
              style={{
                padding: "6px 10px", fontSize: 12, fontWeight: 500,
                border: "1px solid #E0E3EA", borderRadius: 6,
                background: "#fff", color: "#0C1829", cursor: "pointer", outline: "none",
              }}
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="RESOLVED">Resolved</option>
            </select>

            <select
              value={filterType}
              onChange={e => setFilterType(e.target.value as FilterType)}
              style={{
                padding: "6px 10px", fontSize: 12, fontWeight: 500,
                border: "1px solid #E0E3EA", borderRadius: 6,
                background: "#fff", color: "#0C1829", cursor: "pointer", outline: "none",
              }}
            >
              <option value="ALL">All Types</option>
              {Object.entries(TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>

            <select
              value={filterSeverity}
              onChange={e => setFilterSeverity(e.target.value as FilterSeverity)}
              style={{
                padding: "6px 10px", fontSize: 12, fontWeight: 500,
                border: "1px solid #E0E3EA", borderRadius: 6,
                background: "#fff", color: "#0C1829", cursor: "pointer", outline: "none",
              }}
            >
              <option value="ALL">All Severity</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </div>

        {/* Alert list */}
        <div style={{ flex: 1, overflowY: "auto", padding: "16px 24px" }}>
          {filtered.length === 0 && (
            <div style={{ textAlign: "center", padding: "60px 0" }}>
              <CheckCircle size={36} color="#BBF7D0" style={{ marginBottom: 12 }} />
              <div style={{ fontSize: 14, fontWeight: 600, color: "#5C6880" }}>No alerts match your filters</div>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {filtered.map(alert => (
              <div
                key={alert.id}
                onClick={() => setSelected(selected?.id === alert.id ? null : alert)}
                style={{
                  background: selected?.id === alert.id ? SEVERITY_BG[alert.severity] : "#fff",
                  border: `1px solid ${selected?.id === alert.id ? SEVERITY_BORDER[alert.severity] : "#E0E3EA"}`,
                  borderRadius: 8,
                  padding: "12px 16px",
                  cursor: "pointer",
                  opacity: alert.resolved ? 0.65 : 1,
                  display: "grid",
                  gridTemplateColumns: "auto 1fr auto auto auto auto",
                  alignItems: "center",
                  gap: 14,
                  transition: "all 0.12s",
                }}
                onMouseEnter={e => { if (selected?.id !== alert.id) e.currentTarget.style.background = "#F8F9FB"; }}
                onMouseLeave={e => { if (selected?.id !== alert.id) e.currentTarget.style.background = "#fff"; }}
              >
                {/* Severity indicator */}
                <div style={{
                  width: 4, height: 36, borderRadius: 2,
                  background: alert.resolved ? "#E0E3EA" : SEVERITY_COLOR[alert.severity],
                }} />

                {/* Content */}
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
                    <span style={{
                      fontSize: 10, fontWeight: 700,
                      color: alert.resolved ? "#8C96AA" : SEVERITY_COLOR[alert.severity],
                      background: alert.resolved ? "#F4F5F7" : SEVERITY_BG[alert.severity],
                      border: `1px solid ${alert.resolved ? "#E0E3EA" : SEVERITY_BORDER[alert.severity]}`,
                      borderRadius: 4, padding: "2px 7px",
                      textTransform: "uppercase", letterSpacing: "0.04em",
                    }}>
                      {TYPE_LABELS[alert.type]}
                    </span>
                    <span style={{
                      fontSize: 10, fontWeight: 600,
                      color: "#8C96AA",
                      textTransform: "uppercase", letterSpacing: "0.04em",
                    }}>
                      {alert.severity}
                    </span>
                    {alert.resolved && (
                      <span style={{ fontSize: 10, color: "#15803D", fontWeight: 600, display: "flex", alignItems: "center", gap: 3 }}>
                        <CheckCircle size={9} />
                        Resolved
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: 14, fontWeight: 800, color: "#0C1829", letterSpacing: "0.05em" }}>
                      {alert.plate}
                    </span>
                    <span style={{ fontSize: 11, color: "#5C6880" }}>at {alert.cameraName}</span>
                  </div>
                </div>

                {/* Timestamp */}
                <div style={{ display: "flex", alignItems: "center", gap: 4, color: "#8C96AA" }}>
                  <Clock size={10} />
                  <span style={{ fontSize: 11, fontFamily: "var(--font-mono)" }}>{alert.timestamp}</span>
                </div>

                {/* Alert ID */}
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "#8C96AA" }}>{alert.id}</div>

                {/* Actions */}
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  {alert.type === "BLACKLIST" && onTrackVehicle && (
                    <button
                      onClick={e => { e.stopPropagation(); onTrackVehicle(alert.plate); }}
                      style={{
                        padding: "5px 10px",
                        fontSize: 11, fontWeight: 600,
                        background: "#EEF2FD", color: "var(--color-blue)",
                        border: "1px solid #C7D5FB", borderRadius: 5,
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                        display: "flex", alignItems: "center", gap: 4,
                      }}
                    >
                      <Navigation size={10} />
                      Track
                    </button>
                  )}
                  {!alert.resolved && (
                    <button
                      onClick={e => { e.stopPropagation(); resolve(alert.id); }}
                      style={{
                        padding: "5px 12px",
                        fontSize: 11, fontWeight: 600,
                        background: "#F0FDF4", color: "#15803D",
                        border: "1px solid #BBF7D0", borderRadius: 5,
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Resolve
                    </button>
                  )}
                  {alert.resolved && <div style={{ width: 66 }} />}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Detail panel */}
      {selected && (
        <div style={{
          width: 340,
          borderLeft: "1px solid #E0E3EA",
          background: "#fff",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}>
          <div style={{
            padding: "16px 16px",
            borderBottom: "1px solid #E0E3EA",
            display: "flex", alignItems: "center", justifyContent: "space-between",
          }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: "#0C1829" }}>Alert Detail</span>
            <button onClick={() => setSelected(null)} style={{ border: "none", background: "none", cursor: "pointer" }}>
              <X size={14} color="#8C96AA" />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "16px" }}>
            {/* Status badge */}
            <div style={{
              background: selected.resolved ? "#F0FDF4" : SEVERITY_BG[selected.severity],
              border: `1px solid ${selected.resolved ? "#BBF7D0" : SEVERITY_BORDER[selected.severity]}`,
              borderRadius: 8, padding: "12px",
              marginBottom: 16, display: "flex", alignItems: "center", gap: 8,
            }}>
              {selected.resolved
                ? <CheckCircle size={16} color="#15803D" />
                : <AlertTriangle size={16} color={SEVERITY_COLOR[selected.severity]} />
              }
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: selected.resolved ? "#15803D" : SEVERITY_COLOR[selected.severity] }}>
                  {selected.resolved ? "Resolved" : `${selected.severity} Severity Alert`}
                </div>
                <div style={{ fontSize: 11, color: "#5C6880" }}>{TYPE_LABELS[selected.type]}</div>
              </div>
            </div>

            {/* Plate */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 10, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Vehicle Plate</div>
              <div style={{
                fontFamily: "var(--font-mono)", fontSize: 22, fontWeight: 800,
                color: "#0C1829", letterSpacing: "0.1em",
                background: "#F8F9FB", border: "1px solid #E0E3EA",
                borderRadius: 7, padding: "10px 14px", display: "inline-block",
              }}>
                {selected.plate}
              </div>
            </div>

            {/* Fields */}
            {[
              { label: "Alert ID", value: selected.id, mono: true },
              { label: "Camera", value: selected.cameraName },
              { label: "Camera ID", value: selected.cameraId, mono: true },
              { label: "Timestamp", value: selected.timestamp, mono: true },
            ].map(f => (
              <div key={f.label} style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 10, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 3 }}>{f.label}</div>
                <div style={{
                  fontSize: 12, fontWeight: 600, color: "#0C1829",
                  fontFamily: f.mono ? "var(--font-mono)" : "var(--font-sans)",
                }}>
                  {f.value}
                </div>
              </div>
            ))}

            {/* Details */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 10, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Details</div>
              <div style={{
                fontSize: 12, color: "#5C6880", lineHeight: 1.6,
                background: "#F8F9FB", border: "1px solid #E0E3EA",
                borderRadius: 6, padding: "10px 12px",
              }}>
                {selected.details}
              </div>
            </div>

            {/* Track Vehicle — blacklist only */}
            {selected.type === "BLACKLIST" && onTrackVehicle && (
              <button
                onClick={() => onTrackVehicle(selected.plate)}
                style={{
                  width: "100%", padding: "11px",
                  background: "var(--color-blue)", color: "#fff",
                  border: "none", borderRadius: 8,
                  fontSize: 13, fontWeight: 700, cursor: "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                  marginBottom: 8,
                }}
              >
                <Navigation size={14} />
                Track Vehicle Trajectory
              </button>
            )}

            {/* Resolve */}
            {!selected.resolved && (
              <button
                onClick={() => resolve(selected.id)}
                style={{
                  width: "100%", padding: "11px",
                  background: "#15803D", color: "#fff",
                  border: "none", borderRadius: 8,
                  fontSize: 13, fontWeight: 700, cursor: "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                }}
              >
                <CheckCircle size={14} />
                Mark Resolved
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
