import { useState } from "react";
import { CAMERAS, type BlacklistEntry } from "../data/mock";
import { Plus, Trash2, CheckCircle, X, User, Cloud, AlertTriangle } from "lucide-react";

type ControlTab = "blacklist" | "zones" | "cameras" | "audit";

const AUDIT_LOG = [
  { id: "AUD-041", time: "09:42:18", user: "Sgt. Mehta", action: "Blacklist Add", detail: "Added GJ01AB3441 — FIR: AHM-2026-1192", type: "ADD", priority: "HIGH" },
  { id: "AUD-040", time: "09:31:05", user: "Inspector Rao", action: "Alert Resolved", detail: "Resolved ALT-007 — Blacklist hit on DL8CAF0012 at CAM-009", type: "RESOLVE", priority: "HIGH" },
  { id: "AUD-039", time: "09:14:52", user: "System", action: "Auto Alert", detail: "Speed violation: GJ02PQ3301 at 94 km/h on NH-48 (CAM-009)", type: "AUTO", priority: "MEDIUM" },
  { id: "AUD-038", time: "08:58:33", user: "Const. Sharma", action: "Zone Deactivated", detail: "Hebbal–Airport Corridor zone ENFORCEMENT deactivated for maintenance", type: "ZONE", priority: "MEDIUM" },
  { id: "AUD-037", time: "08:44:11", user: "System", action: "Camera Offline", detail: "CAM-014 (Naroda GIDC) went offline. Last heartbeat 08:44:09", type: "CAM", priority: "MEDIUM" },
  { id: "AUD-036", time: "08:31:27", user: "Sgt. Patel", action: "Trajectory Query", detail: "Plate TN10AZ5521 queried — 5 hops reconstructed over 2h 14m", type: "QUERY", priority: "LOW" },
  { id: "AUD-035", time: "08:22:44", user: "Inspector Rao", action: "Blacklist Remove", detail: "Removed GJ01KL9901 — matter resolved, FIR closed", type: "REMOVE", priority: "LOW" },
  { id: "AUD-034", time: "08:10:19", user: "System", action: "Auto Alert", detail: "Loitering: GJ01HB2290 at CAM-006 — 3 sightings in 90 min", type: "AUTO", priority: "MEDIUM" },
  { id: "AUD-033", time: "07:55:03", user: "Const. Verma", action: "Alert Resolved", detail: "Resolved ALT-004 — Zone intrusion by GJ01RS7712 at Raj Bhavan perimeter", type: "RESOLVE", priority: "HIGH" },
  { id: "AUD-032", time: "07:40:38", user: "System", action: "Shift Start", detail: "Morning shift system check — 21/24 cameras operational", type: "SYS", priority: "LOW" },
  { id: "AUD-031", time: "07:30:00", user: "System", action: "Daily Reset", detail: "Detection counters reset. Yesterday total: 132,041 reads across 24 cameras", type: "SYS", priority: "LOW" },
  { id: "AUD-030", time: "07:12:14", user: "Sgt. Mehta", action: "Zone Activated", detail: "MG Road Pedestrian Zone MONITORED reactivated after weekend", type: "ZONE", priority: "LOW" },
];

export interface Zone {
  id: string;
  name: string;
  type: "RESTRICTED" | "MONITORED" | "ENFORCEMENT";
  cameras: string[];
  active: boolean;
  createdAt: string;
  description: string;
}

const DEMO_ZONES: Zone[] = [
  {
    id: "ZONE-001", name: "Ashram Road VIP & Government Corridor",
    type: "RESTRICTED", cameras: ["CAM-012", "CAM-013", "CAM-024"],
    active: true, createdAt: "2026-01-15",
    description: "High security government arterial along Ashram Road. Auto-intercept on any blacklisted vehicle plate.",
  },
  {
    id: "ZONE-002", name: "CG Road Commercial Pedestrian Zone",
    type: "MONITORED", cameras: ["CAM-009", "CAM-010", "CAM-011"],
    active: true, createdAt: "2026-03-20",
    description: "Pedestrian shopping district. Monitor vehicle density index and trigger loitering warnings above index 85.",
  },
  {
    id: "ZONE-003", name: "SG Highway Automated Speed Trap",
    type: "ENFORCEMENT", cameras: ["CAM-001", "CAM-003", "CAM-004"],
    active: true, createdAt: "2026-02-10",
    description: "Section speed enforcement. Speed limit 70 km/h with instant e-challan generation.",
  },
];

const PRIORITY_COLOR: Record<string, string> = { HIGH: "#DC2626", MEDIUM: "#B45309", LOW: "#15803D" };
const PRIORITY_BG: Record<string, string> = { HIGH: "#FEF2F2", MEDIUM: "#FFFBEB", LOW: "#F0FDF4" };

interface ControlProps {
  blacklist?: BlacklistEntry[];
  blacklistLoaded?: boolean;
  onBlacklistChange?: (updated: BlacklistEntry[]) => void;
}

export default function Control({ blacklist: externalBlacklist, blacklistLoaded = true, onBlacklistChange }: ControlProps) {
  const [activeTab, setActiveTab] = useState<ControlTab>("blacklist");
  const [localBlacklist, setLocalBlacklist] = useState<BlacklistEntry[]>(() => {
    try {
      const saved = localStorage.getItem("marg_drashti_blacklist");
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  // Blacklist with local storage sync
  const blacklist = externalBlacklist ?? localBlacklist;
  const setBlacklist = (updater: BlacklistEntry[] | ((prev: BlacklistEntry[]) => BlacklistEntry[])) => {
    const next = typeof updater === "function" ? updater(blacklist) : updater;
    try {
      localStorage.setItem("marg_drashti_blacklist", JSON.stringify(next));
    } catch {}
    if (onBlacklistChange) onBlacklistChange(next);
    else setLocalBlacklist(next);
  };

  // Zones with LocalStorage Persistence
  const [zones, setZones] = useState<Zone[]>(() => {
    try {
      const saved = localStorage.getItem("marg_drashti_zones");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEMO_ZONES;
  });

  const saveZones = (updated: Zone[]) => {
    setZones(updated);
    try {
      localStorage.setItem("marg_drashti_zones", JSON.stringify(updated));
    } catch {}
  };

  const [selected, setSelected] = useState<BlacklistEntry | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<BlacklistEntry | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newPlate, setNewPlate] = useState("");
  const [newReason, setNewReason] = useState("");
  const [newPriority, setNewPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("MEDIUM");
  const [addSuccess, setAddSuccess] = useState(false);

  // Define Zone State
  const [showDefineZone, setShowDefineZone] = useState(false);
  const [zoneName, setZoneName] = useState("");
  const [zoneType, setZoneType] = useState<"RESTRICTED" | "MONITORED" | "ENFORCEMENT">("ENFORCEMENT");
  const [zoneDescription, setZoneDescription] = useState("");
  const [selectedCameras, setSelectedCameras] = useState<string[]>(["CAM-001", "CAM-002"]);
  const [zoneError, setZoneError] = useState("");
  const [zoneSuccess, setZoneSuccess] = useState(false);

  // Audit state
  const [auditList, setAuditList] = useState(AUDIT_LOG);

  const handleAdd = () => {
    if (!newPlate || !newReason) return;
    const entry: BlacklistEntry = {
      id: `BL-${String(blacklist.length + 1).padStart(3, "0")}`,
      plate: newPlate.toUpperCase().trim(),
      reason: newReason.trim(),
      addedBy: "Current Officer",
      addedAt: new Date().toLocaleString("en-IN"),
      priority: newPriority,
      lastAlert: null,
      alertCount: 0,
    };
    const nextList = [entry, ...blacklist];
    setBlacklist(nextList);
    setNewPlate("");
    setNewReason("");
    setNewPriority("MEDIUM");
    setShowAddForm(false);
    setAddSuccess(true);

    const auditEntry = {
      id: `AUD-${String(auditList.length + 42).padStart(3, "0")}`,
      time: new Date().toLocaleTimeString("en-IN", { hour12: false }),
      user: "Current Operator",
      action: "Blacklist Add",
      detail: `Added ${entry.plate} (${entry.priority}) — ${entry.reason}`,
      type: "ADD",
      priority: entry.priority,
    };
    setAuditList(prev => [auditEntry, ...prev]);
    setTimeout(() => setAddSuccess(false), 3000);
  };

  const handleRemove = (id: string) => {
    const entryToRemove = blacklist.find(e => e.id === id);
    const nextList = blacklist.filter(e => e.id !== id);
    setBlacklist(nextList);
    if (selected?.id === id) setSelected(null);

    if (entryToRemove) {
      const auditEntry = {
        id: `AUD-${String(auditList.length + 42).padStart(3, "0")}`,
        time: new Date().toLocaleTimeString("en-IN", { hour12: false }),
        user: "Current Operator",
        action: "Blacklist Remove",
        detail: `Removed plate ${entryToRemove.plate} from registry`,
        type: "REMOVE",
        priority: "LOW",
      };
      setAuditList(prev => [auditEntry, ...prev]);
    }
  };

  const handleSaveZone = () => {
    if (!zoneName.trim()) {
      setZoneError("Please enter a name for the zone.");
      return;
    }
    if (selectedCameras.length === 0) {
      setZoneError("Please link at least one intersection camera.");
      return;
    }

    const newZone: Zone = {
      id: `ZONE-${String(zones.length + 1).padStart(3, "0")}`,
      name: zoneName.trim(),
      type: zoneType,
      cameras: selectedCameras,
      active: true,
      createdAt: new Date().toISOString().split("T")[0],
      description: zoneDescription.trim() || `Active ${zoneType.toLowerCase()} zone covering ${selectedCameras.length} intersection cameras.`,
    };

    const updated = [newZone, ...zones];
    saveZones(updated);

    const auditEntry = {
      id: `AUD-${String(auditList.length + 42).padStart(3, "0")}`,
      time: new Date().toLocaleTimeString("en-IN", { hour12: false }),
      user: "Current Operator",
      action: "Zone Created",
      detail: `Defined ${newZone.type} zone: ${newZone.name} (${newZone.cameras.join(", ")})`,
      type: "ZONE",
      priority: "MEDIUM",
    };
    setAuditList(prev => [auditEntry, ...prev]);

    setZoneName("");
    setZoneDescription("");
    setSelectedCameras(["CAM-001"]);
    setZoneError("");
    setShowDefineZone(false);
    setZoneSuccess(true);
    setTimeout(() => setZoneSuccess(false), 3500);
  };

  const handleToggleZone = (zoneId: string) => {
    const updated = zones.map(z => z.id === zoneId ? { ...z, active: !z.active } : z);
    saveZones(updated);
    const target = updated.find(z => z.id === zoneId);
    if (target) {
      const auditEntry = {
        id: `AUD-${String(auditList.length + 42).padStart(3, "0")}`,
        time: new Date().toLocaleTimeString("en-IN", { hour12: false }),
        user: "Current Operator",
        action: target.active ? "Zone Activated" : "Zone Deactivated",
        detail: `${target.name} is now ${target.active ? "ACTIVE" : "INACTIVE"}`,
        type: "ZONE",
        priority: "LOW",
      };
      setAuditList(prev => [auditEntry, ...prev]);
    }
  };

  const handleDeleteZone = (zoneId: string) => {
    const target = zones.find(z => z.id === zoneId);
    const updated = zones.filter(z => z.id !== zoneId);
    saveZones(updated);
    if (target) {
      const auditEntry = {
        id: `AUD-${String(auditList.length + 42).padStart(3, "0")}`,
        time: new Date().toLocaleTimeString("en-IN", { hour12: false }),
        user: "Current Operator",
        action: "Zone Deleted",
        detail: `Deleted zone ${target.name} (${target.id})`,
        type: "ZONE",
        priority: "MEDIUM",
      };
      setAuditList(prev => [auditEntry, ...prev]);
    }
  };

  const toggleCameraSelection = (camId: string) => {
    setSelectedCameras(prev =>
      prev.includes(camId) ? prev.filter(c => c !== camId) : [...prev, camId]
    );
  };

  const tabs: { id: ControlTab; label: string }[] = [
    { id: "blacklist", label: "Blacklist" },
    { id: "zones", label: "Zone Management" },
    { id: "cameras", label: "Camera Registry" },
    { id: "audit", label: "Audit Log" },
  ];

  return (
    <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", background: "#F4F5F7" }}>
        {/* Tab header */}
        <div style={{ background: "#fff", borderBottom: "1px solid #E0E3EA" }}>
          <div style={{ padding: "0 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex" }}>
              {tabs.map(t => (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  style={{
                    padding: "14px 16px",
                    border: "none", background: "none", cursor: "pointer",
                    fontSize: 13, fontWeight: activeTab === t.id ? 700 : 500,
                    color: activeTab === t.id ? "#0C1829" : "#8C96AA",
                    borderBottom: activeTab === t.id ? "2px solid #2455E8" : "2px solid transparent",
                    marginBottom: -1, transition: "color 0.15s",
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === "blacklist" && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "#15803D" }}>
                  <Cloud size={11} />
                  Persistent Storage Active
                </div>
                {addSuccess && (
                  <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "#15803D", fontWeight: 600 }}>
                    <CheckCircle size={12} /> Entry added & saved
                  </div>
                )}
                <button
                  onClick={() => setShowAddForm(true)}
                  style={{
                    display: "flex", alignItems: "center", gap: 6,
                    padding: "7px 14px",
                    background: "#2455E8", color: "#fff",
                    border: "none", borderRadius: 7,
                    fontSize: 12, fontWeight: 700, cursor: "pointer",
                  }}
                >
                  <Plus size={12} />
                  Add to Blacklist
                </button>
              </div>
            )}

            {activeTab === "zones" && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {zoneSuccess && (
                  <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "#15803D", fontWeight: 600 }}>
                    <CheckCircle size={12} /> Zone Defined & Saved
                  </div>
                )}
                <button
                  onClick={() => setShowDefineZone(true)}
                  style={{
                    display: "flex", alignItems: "center", gap: 6,
                    padding: "7px 14px",
                    background: "#2455E8", color: "#fff",
                    border: "none", borderRadius: 7,
                    fontSize: 12, fontWeight: 700, cursor: "pointer",
                  }}
                >
                  <Plus size={12} />
                  Define Zone
                </button>
              </div>
            )}
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>
          {/* BLACKLIST TAB */}
          {activeTab === "blacklist" && (
            <>
              {/* Add form */}
              {showAddForm && (
                <div style={{
                  background: "#fff", border: "1px solid #E0E3EA", borderRadius: 10,
                  padding: "20px", marginBottom: 16,
                  boxShadow: "0 4px 20px rgba(12,24,41,0.06)",
                }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: "#0C1829" }}>Add New Blacklist Entry</span>
                    <button onClick={() => setShowAddForm(false)} style={{ border: "none", background: "none", cursor: "pointer" }}>
                      <X size={14} color="#8C96AA" />
                    </button>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr 1fr", gap: 12, marginBottom: 12 }}>
                    <div>
                      <label style={{ fontSize: 11, color: "#5C6880", fontWeight: 600, display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>Plate Number</label>
                      <input
                        value={newPlate}
                        onChange={e => setNewPlate(e.target.value.toUpperCase())}
                        placeholder="GJ01AB1234"
                        style={{
                          width: "100%", padding: "8px 10px",
                          fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 600, letterSpacing: "0.06em",
                          border: "1.5px solid #E0E3EA", borderRadius: 6, outline: "none",
                          color: "#0C1829", boxSizing: "border-box",
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: "#5C6880", fontWeight: 600, display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>Reason</label>
                      <input
                        value={newReason}
                        onChange={e => setNewReason(e.target.value)}
                        placeholder="FIR reference, stolen report, speeding warrant"
                        style={{
                          width: "100%", padding: "8px 10px",
                          fontSize: 12,
                          border: "1.5px solid #E0E3EA", borderRadius: 6, outline: "none",
                          color: "#0C1829", boxSizing: "border-box",
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: "#5C6880", fontWeight: 600, display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>Priority</label>
                      <select
                        value={newPriority}
                        onChange={e => setNewPriority(e.target.value as any)}
                        style={{
                          width: "100%", padding: "8px 10px",
                          fontSize: 12, border: "1.5px solid #E0E3EA", borderRadius: 6, outline: "none",
                          color: "#0C1829", background: "#fff", cursor: "pointer", boxSizing: "border-box",
                        }}
                      >
                        <option value="HIGH">High</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="LOW">Low</option>
                      </select>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                    <button onClick={() => setShowAddForm(false)} style={{ padding: "8px 16px", fontSize: 12, fontWeight: 600, border: "1px solid #E0E3EA", borderRadius: 6, background: "#fff", cursor: "pointer", color: "#5C6880" }}>
                      Cancel
                    </button>
                    <button
                      onClick={handleAdd}
                      disabled={!newPlate || !newReason}
                      style={{
                        padding: "8px 16px", fontSize: 12, fontWeight: 700,
                        background: !newPlate || !newReason ? "#F4F5F7" : "#2455E8",
                        color: !newPlate || !newReason ? "#8C96AA" : "#fff",
                        border: "none", borderRadius: 6, cursor: !newPlate || !newReason ? "not-allowed" : "pointer",
                      }}
                    >
                      Save to Blacklist
                    </button>
                  </div>
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {blacklist.map(entry => (
                  <div
                    key={entry.id}
                    onClick={() => setSelected(selected?.id === entry.id ? null : entry)}
                    style={{
                      background: selected?.id === entry.id ? "#EEF2FD" : "#fff",
                      border: `1px solid ${selected?.id === entry.id ? "#2455E8" : "#E0E3EA"}`,
                      borderRadius: 8, padding: "12px 16px",
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      cursor: "pointer", transition: "all 0.15s",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                      <span style={{
                        fontFamily: "var(--font-mono)", fontSize: 14, fontWeight: 800,
                        color: "#0C1829", background: "#F4F5F7", border: "1px solid #E0E3EA",
                        borderRadius: 5, padding: "3px 8px", letterSpacing: "0.06em",
                      }}>
                        {entry.plate}
                      </span>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "#0C1829", marginBottom: 2 }}>{entry.reason}</div>
                        <div style={{ fontSize: 11, color: "#8C96AA" }}>
                          Added {entry.addedAt} by {entry.addedBy}
                          {entry.lastAlert && ` · Last alert: ${entry.lastAlert}`}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{
                        fontSize: 10, fontWeight: 700,
                        color: PRIORITY_COLOR[entry.priority],
                        background: PRIORITY_BG[entry.priority],
                        border: `1px solid ${PRIORITY_COLOR[entry.priority]}33`,
                        borderRadius: 4, padding: "2px 7px",
                      }}>
                        {entry.priority}
                      </span>
                      {entry.alertCount > 0 && (
                        <span style={{ fontSize: 11, color: "#DC2626", fontWeight: 700 }}>
                          {entry.alertCount} alerts
                        </span>
                      )}
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          setEntryToDelete(entry);
                        }}
                        style={{
                          background: "#FEF2F2", border: "1px solid #FECACA",
                          borderRadius: 5, padding: "5px 7px", cursor: "pointer",
                          display: "flex", alignItems: "center",
                          transition: "background 0.15s",
                        }}
                        title="Remove from blacklist"
                      >
                        <Trash2 size={12} color="#DC2626" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* DELETE CONFIRMATION MODAL */}
              {entryToDelete && (
                <div
                  onClick={() => setEntryToDelete(null)}
                  style={{
                    position: "fixed",
                    top: 0, left: 0, right: 0, bottom: 0,
                    background: "rgba(12, 24, 41, 0.65)",
                    backdropFilter: "blur(4px)",
                    WebkitBackdropFilter: "blur(4px)",
                    zIndex: 9999,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "20px",
                  }}
                >
                  <div
                    onClick={e => e.stopPropagation()}
                    style={{
                      background: "#fff",
                      borderRadius: 12,
                      maxWidth: 490,
                      width: "100%",
                      boxShadow: "0 20px 50px rgba(12, 24, 41, 0.25), 0 0 0 1px rgba(220, 38, 38, 0.15)",
                      overflow: "hidden",
                    }}
                  >
                    {/* Modal Header */}
                    <div style={{
                      padding: "18px 24px",
                      background: "#FEF2F2",
                      borderBottom: "1px solid #FEE2E2",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{
                          width: 34, height: 34, borderRadius: 8,
                          background: "#DC2626", display: "flex", alignItems: "center", justifyContent: "center",
                          color: "#fff", flexShrink: 0,
                        }}>
                          <Trash2 size={17} />
                        </div>
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: "#991B1B" }}>
                            Confirm Blacklist De-Registration
                          </div>
                          <div style={{ fontSize: 11, color: "#B91C1C", fontWeight: 500 }}>
                            Authorization required for target vehicle removal
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => setEntryToDelete(null)}
                        style={{
                          border: "none", background: "none", cursor: "pointer",
                          padding: 4, borderRadius: 6, display: "flex", alignItems: "center",
                        }}
                      >
                        <X size={16} color="#991B1B" />
                      </button>
                    </div>

                    {/* Modal Body */}
                    <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
                      <div style={{ fontSize: 13, color: "#334155", lineHeight: "19px" }}>
                        Are you sure you want to remove this vehicle from the city-wide enforcement blacklist?
                      </div>

                      {/* Target Vehicle Details Card */}
                      <div style={{
                        background: "#F8FAFC",
                        border: "1px solid #E2E8F0",
                        borderRadius: 8,
                        padding: "14px 16px",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                          <span style={{
                            fontFamily: "var(--font-mono)",
                            fontSize: 16,
                            fontWeight: 900,
                            letterSpacing: "0.08em",
                            color: "#0C1829",
                            background: "#fff",
                            border: "1.5px solid #CBD5E1",
                            borderRadius: 6,
                            padding: "4px 10px",
                          }}>
                            {entryToDelete.plate}
                          </span>
                          <span style={{
                            fontSize: 10,
                            fontWeight: 800,
                            color: PRIORITY_COLOR[entryToDelete.priority],
                            background: PRIORITY_BG[entryToDelete.priority],
                            border: `1px solid ${PRIORITY_COLOR[entryToDelete.priority]}40`,
                            borderRadius: 4,
                            padding: "3px 8px",
                          }}>
                            {entryToDelete.priority} PRIORITY
                          </span>
                        </div>

                        <div style={{ fontSize: 13, fontWeight: 600, color: "#0F172A" }}>
                          {entryToDelete.reason}
                        </div>

                        <div style={{ fontSize: 11, color: "#64748B" }}>
                          Registered by {entryToDelete.addedBy} on {entryToDelete.addedAt}
                          {entryToDelete.alertCount > 0 && (
                            <span style={{ color: "#DC2626", fontWeight: 700 }}>
                              {" "}· {entryToDelete.alertCount} alert(s) on record
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Operational Impact Warning */}
                      <div style={{
                        background: "#FFFBEB",
                        border: "1px solid #FDE68A",
                        borderRadius: 8,
                        padding: "12px 14px",
                        display: "flex",
                        gap: 10,
                      }}>
                        <AlertTriangle size={18} color="#D97706" style={{ flexShrink: 0, marginTop: 1 }} />
                        <div style={{ fontSize: 11.5, color: "#92400E", lineHeight: "17px" }}>
                          <strong>Operational Impact:</strong> Removing this vehicle will immediately stop automatic real-time intercept triggers and alert notifications across all 24 ANPR camera nodes for plate <strong>{entryToDelete.plate}</strong>.
                        </div>
                      </div>
                    </div>

                    {/* Modal Actions Footer */}
                    <div style={{
                      padding: "14px 24px 18px",
                      background: "#F8FAFC",
                      borderTop: "1px solid #E2E8F0",
                      display: "flex",
                      justifyContent: "flex-end",
                      gap: 10,
                    }}>
                      <button
                        onClick={() => setEntryToDelete(null)}
                        style={{
                          padding: "9px 18px",
                          fontSize: 12,
                          fontWeight: 600,
                          color: "#475569",
                          background: "#fff",
                          border: "1px solid #CBD5E1",
                          borderRadius: 6,
                          cursor: "pointer",
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => {
                          handleRemove(entryToDelete.id);
                          setEntryToDelete(null);
                        }}
                        style={{
                          padding: "9px 18px",
                          fontSize: 12,
                          fontWeight: 700,
                          color: "#fff",
                          background: "#DC2626",
                          border: "none",
                          borderRadius: 6,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          boxShadow: "0 2px 6px rgba(220, 38, 38, 0.3)",
                        }}
                      >
                        <Trash2 size={13} />
                        Confirm De-Registration
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ZONES TAB */}
          {activeTab === "zones" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                <div style={{ fontSize: 13, color: "#5C6880" }}>
                  {zones.filter(z => z.active).length} active zones · {zones.length} total (Persisted across sessions)
                </div>
                <button
                  onClick={() => setShowDefineZone(true)}
                  style={{
                    display: "flex", alignItems: "center", gap: 6,
                    padding: "7px 14px", background: "#2455E8", color: "#fff",
                    border: "none", borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: "pointer",
                  }}
                >
                  <Plus size={12} /> Define Zone
                </button>
              </div>

              {/* Define Zone Modal */}
              {showDefineZone && (
                <div style={{
                  background: "#fff", border: "2px solid #2455E8", borderRadius: 10, padding: "20px 24px",
                  boxShadow: "0 8px 30px rgba(36,85,232,0.12)", marginBottom: 12,
                }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: "#0C1829" }}>Define Geofenced Enforcement Zone</div>
                      <div style={{ fontSize: 12, color: "#5C6880" }}>Link intersection cameras to trigger automated boundary alerts & enforcement</div>
                    </div>
                    <button onClick={() => setShowDefineZone(false)} style={{ border: "none", background: "none", cursor: "pointer" }}>
                      <X size={16} color="#8C96AA" />
                    </button>
                  </div>

                  {zoneError && (
                    <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626", padding: "8px 12px", borderRadius: 6, fontSize: 12, marginBottom: 12 }}>
                      {zoneError}
                    </div>
                  )}

                  <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginBottom: 16 }}>
                    <div>
                      <label style={{ fontSize: 11, fontWeight: 700, color: "#5C6880", textTransform: "uppercase", display: "block", marginBottom: 6 }}>
                        Zone Title / Corridor Name
                      </label>
                      <input
                        value={zoneName}
                        onChange={e => setZoneName(e.target.value)}
                        placeholder="e.g. Paldi-Ashram Road Fast Lane or SG Highway South VIP"
                        style={{
                          width: "100%", padding: "9px 12px", fontSize: 13, border: "1.5px solid #E0E3EA",
                          borderRadius: 6, outline: "none", boxSizing: "border-box", color: "#0C1829",
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, fontWeight: 700, color: "#5C6880", textTransform: "uppercase", display: "block", marginBottom: 6 }}>
                        Enforcement Policy
                      </label>
                      <select
                        value={zoneType}
                        onChange={e => setZoneType(e.target.value as any)}
                        style={{
                          width: "100%", padding: "9px 12px", fontSize: 13, border: "1.5px solid #E0E3EA",
                          borderRadius: 6, outline: "none", boxSizing: "border-box", color: "#0C1829", background: "#fff",
                        }}
                      >
                        <option value="ENFORCEMENT">ENFORCEMENT (Speed & Rules)</option>
                        <option value="RESTRICTED">RESTRICTED (Zero Unauthorized)</option>
                        <option value="MONITORED">MONITORED (Traffic & Congestion)</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ fontSize: 11, fontWeight: 700, color: "#5C6880", textTransform: "uppercase", display: "block", marginBottom: 6 }}>
                      Enforcement Rules & Policy Notes
                    </label>
                    <input
                      value={zoneDescription}
                      onChange={e => setZoneDescription(e.target.value)}
                      placeholder="e.g. Heavy commercial vehicles forbidden 08:00 - 20:00. Blacklist triggers immediate patrol dispatch."
                      style={{
                        width: "100%", padding: "9px 12px", fontSize: 13, border: "1.5px solid #E0E3EA",
                        borderRadius: 6, outline: "none", boxSizing: "border-box", color: "#0C1829",
                      }}
                    />
                  </div>

                  <div style={{ marginBottom: 18 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <label style={{ fontSize: 11, fontWeight: 700, color: "#5C6880", textTransform: "uppercase" }}>
                        Select Associated Road Cameras ({selectedCameras.length} selected)
                      </label>
                      <div style={{ fontSize: 11, color: "#2455E8", cursor: "pointer", fontWeight: 600 }} onClick={() => setSelectedCameras(CAMERAS.map(c => c.id))}>
                        Select All Cameras
                      </div>
                    </div>
                    <div style={{
                      display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, maxHeight: 160, overflowY: "auto",
                      border: "1px solid #E0E3EA", borderRadius: 6, padding: 8, background: "#F9FAFB",
                    }}>
                      {CAMERAS.map(cam => {
                        const isChecked = selectedCameras.includes(cam.id);
                        return (
                          <div
                            key={cam.id}
                            onClick={() => toggleCameraSelection(cam.id)}
                            style={{
                              display: "flex", alignItems: "center", gap: 6, padding: "5px 8px", borderRadius: 5,
                              background: isChecked ? "#EEF2FD" : "#fff",
                              border: `1px solid ${isChecked ? "#2455E8" : "#E0E3EA"}`,
                              cursor: "pointer", userSelect: "none",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              readOnly
                              style={{ cursor: "pointer" }}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 11, fontWeight: 700, color: isChecked ? "#2455E8" : "#0C1829" }}>
                                {cam.id}
                              </div>
                              <div style={{ fontSize: 10, color: "#8C96AA", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {cam.name}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                    <button
                      onClick={() => setShowDefineZone(false)}
                      style={{ padding: "8px 16px", fontSize: 12, fontWeight: 600, border: "1px solid #E0E3EA", borderRadius: 6, background: "#fff", cursor: "pointer", color: "#5C6880" }}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveZone}
                      style={{
                        padding: "8px 20px", fontSize: 12, fontWeight: 700, background: "#2455E8", color: "#fff",
                        border: "none", borderRadius: 6, cursor: "pointer",
                      }}
                    >
                      Save & Activate Zone
                    </button>
                  </div>
                </div>
              )}

              {zones.map(zone => (
                <div key={zone.id} style={{
                  background: "#fff", border: "1px solid #E0E3EA", borderRadius: 10, padding: "16px 20px",
                  display: "grid", gridTemplateColumns: "1fr auto", gap: 16, alignItems: "start",
                }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: "#0C1829" }}>{zone.name}</span>
                      <span style={{
                        fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em",
                        color: zone.type === "RESTRICTED" ? "#DC2626" : zone.type === "ENFORCEMENT" ? "#B45309" : "#2455E8",
                        background: zone.type === "RESTRICTED" ? "#FEF2F2" : zone.type === "ENFORCEMENT" ? "#FFFBEB" : "#EEF2FD",
                        border: `1px solid ${zone.type === "RESTRICTED" ? "#FECACA" : zone.type === "ENFORCEMENT" ? "#FDE68A" : "#C7D4F8"}`,
                        borderRadius: 4, padding: "2px 7px",
                      }}>
                        {zone.type}
                      </span>
                      <span style={{
                        fontSize: 10, fontWeight: 600,
                        color: zone.active ? "#15803D" : "#8C96AA",
                        background: zone.active ? "#F0FDF4" : "#F4F5F7",
                        border: `1px solid ${zone.active ? "#BBF7D0" : "#E0E3EA"}`,
                        borderRadius: 4, padding: "2px 7px",
                      }}>
                        {zone.active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "#5C6880", marginBottom: 10, lineHeight: 1.5 }}>{zone.description}</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                      {zone.cameras.map(camId => (
                        <span key={camId} style={{
                          fontFamily: "var(--font-mono)", fontSize: 10, color: "#5C6880",
                          background: "#F4F5F7", border: "1px solid #E0E3EA",
                          borderRadius: 4, padding: "2px 6px",
                        }}>{camId}</span>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexShrink: 0, alignItems: "center" }}>
                    <button
                      onClick={() => handleToggleZone(zone.id)}
                      style={{
                        padding: "6px 12px", fontSize: 11, fontWeight: 600,
                        background: zone.active ? "#FEF2F2" : "#F0FDF4",
                        color: zone.active ? "#DC2626" : "#15803D",
                        border: `1px solid ${zone.active ? "#FECACA" : "#BBF7D0"}`,
                        borderRadius: 5, cursor: "pointer",
                      }}
                    >
                      {zone.active ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      onClick={() => handleDeleteZone(zone.id)}
                      style={{
                        padding: "6px 9px", background: "#FEF2F2", border: "1px solid #FECACA",
                        borderRadius: 5, cursor: "pointer", display: "flex", alignItems: "center",
                      }}
                      title="Delete Zone"
                    >
                      <Trash2 size={12} color="#DC2626" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* AUDIT LOG TAB */}
          {activeTab === "audit" && (
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 2 }}>System Audit Log</div>
                  <div style={{ fontSize: 11, color: "#8C96AA" }}>All operator actions and system events — tamper-evident record</div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  {(["ALL", "ADD", "RESOLVE", "AUTO", "ZONE", "CAM", "QUERY", "SYS", "REMOVE"] as const).map(f => (
                    <button key={f} style={{
                      padding: "4px 9px", fontSize: 10, fontWeight: 600, borderRadius: 4, cursor: "pointer", border: "1px solid #E0E3EA",
                      background: "#fff", color: "#5C6880",
                    }}>{f === "ALL" ? "All" : f}</button>
                  ))}
                </div>
              </div>

              {/* Stats strip */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 16 }}>
                {[
                  { label: "Actions Today", value: auditList.length.toString(), color: "#2455E8" },
                  { label: "Auto Alerts", value: "18", color: "#DC2626" },
                  { label: "Operator Actions", value: (auditList.length - 18).toString(), color: "#0C1829" },
                  { label: "System Events", value: "12", color: "#8C96AA" },
                ].map(s => (
                  <div key={s.label} style={{ background: "#fff", border: "1px solid #E0E3EA", borderRadius: 8, padding: "12px 14px" }}>
                    <div style={{ fontSize: 10, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 3 }}>{s.label}</div>
                    <div style={{ fontFamily: "var(--font-mono)", fontSize: 22, fontWeight: 800, color: s.color }}>{s.value}</div>
                  </div>
                ))}
              </div>

              <div style={{ background: "#fff", border: "1px solid #E0E3EA", borderRadius: 10, overflow: "hidden" }}>
                <div style={{
                  display: "grid", gridTemplateColumns: "90px 90px 120px 1fr 80px",
                  background: "#F4F5F7", borderBottom: "1px solid #E0E3EA",
                  padding: "8px 14px", gap: 12,
                }}>
                  {["Time", "Event ID", "User", "Detail", "Type"].map(h => (
                    <div key={h} style={{ fontSize: 10, fontWeight: 700, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em" }}>{h}</div>
                  ))}
                </div>
                {auditList.map((entry, i) => {
                  const typeColors: Record<string, { color: string; bg: string; border: string }> = {
                    ADD: { color: "#DC2626", bg: "#FEF2F2", border: "#FECACA" },
                    REMOVE: { color: "#B45309", bg: "#FFFBEB", border: "#FDE68A" },
                    RESOLVE: { color: "#15803D", bg: "#F0FDF4", border: "#BBF7D0" },
                    AUTO: { color: "#B45309", bg: "#FFFBEB", border: "#FDE68A" },
                    ZONE: { color: "#6D28D9", bg: "#F5F3FF", border: "#DDD6FE" },
                    CAM: { color: "#DC2626", bg: "#FEF2F2", border: "#FECACA" },
                    QUERY: { color: "#2455E8", bg: "#EEF2FD", border: "#C7D4F8" },
                    SYS: { color: "#8C96AA", bg: "#F4F5F7", border: "#E0E3EA" },
                  };
                  const tc = typeColors[entry.type] ?? typeColors.SYS;
                  return (
                    <div key={entry.id + i} style={{
                      display: "grid", gridTemplateColumns: "90px 90px 120px 1fr 80px",
                      padding: "10px 14px", gap: 12, alignItems: "center",
                      borderBottom: i < auditList.length - 1 ? "1px solid #F4F5F7" : "none",
                      background: i % 2 === 0 ? "#fff" : "#FAFBFC",
                    }}>
                      <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 600, color: "#5C6880" }}>{entry.time}</div>
                      <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "#8C96AA" }}>{entry.id}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        <div style={{ width: 20, height: 20, borderRadius: "50%", background: "#EEF2FD", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          <User size={10} color="#2455E8" />
                        </div>
                        <span style={{ fontSize: 11, fontWeight: 500, color: "#0C1829", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{entry.user}</span>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 600, color: "#0C1829", marginBottom: 1 }}>{entry.action}</div>
                        <div style={{ fontSize: 10, color: "#8C96AA", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{entry.detail}</div>
                      </div>
                      <span style={{ fontSize: 9, fontWeight: 700, color: tc.color, background: tc.bg, border: `1px solid ${tc.border}`, borderRadius: 4, padding: "2px 6px", textAlign: "center", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                        {entry.type}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* CAMERAS TAB */}
          {activeTab === "cameras" && (
            <div>
              <div style={{ marginBottom: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, maxWidth: 600 }}>
                <div style={{ background: "#fff", border: "1px solid #E0E3EA", borderRadius: 8, padding: "14px 16px" }}>
                  <div style={{ fontSize: 11, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Total Cameras</div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: "#0C1829", fontFamily: "var(--font-mono)" }}>24</div>
                </div>
                <div style={{ background: "#fff", border: "1px solid #E0E3EA", borderRadius: 8, padding: "14px 16px" }}>
                  <div style={{ fontSize: 11, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Network Uptime</div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: "#15803D", fontFamily: "var(--font-mono)" }}>87.5%</div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
                {CAMERAS.map(cam => (
                  <div key={cam.id} style={{
                    background: "#fff", border: "1px solid #E0E3EA", borderRadius: 8, padding: "12px 14px",
                    display: "flex", alignItems: "center", gap: 12,
                    opacity: cam.status === "offline" ? 0.65 : 1,
                  }}>
                    <div style={{
                      width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
                      background: cam.status === "active" ? "#22C55E" : cam.status === "offline" ? "#DC2626" : "#F59E0B",
                    }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 600, color: "#0C1829", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {cam.name}
                      </div>
                      <div style={{ fontSize: 10, color: "#8C96AA" }}>{cam.road}</div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 700, color: cam.status === "active" ? "#2455E8" : "#8C96AA" }}>
                        {cam.detectionCount.toLocaleString("en-IN")}
                      </div>
                      <div style={{ fontSize: 10, color: "#8C96AA" }}>detections</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
