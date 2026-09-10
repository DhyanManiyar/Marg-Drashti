import { Map, Search, BarChart2, Bell, Shield, Activity, Home, Camera } from "lucide-react";

type View = "live" | "trajectory" | "analytics" | "alerts" | "control" | "scanner";

interface SidebarProps {
  activeView: View;
  onViewChange: (view: View) => void;
  alertCount: number;
  onHomePage?: () => void;
}

const NAV_ITEMS = [
  { id: "live" as View, label: "Live Map", icon: Map, description: "Surveillance" },
  { id: "scanner" as View, label: "ANPR Scanner", icon: Camera, description: "Plate Recognition" },
  { id: "trajectory" as View, label: "Trajectory", icon: Search, description: "Vehicle Search" },
  { id: "analytics" as View, label: "Analytics", icon: BarChart2, description: "Traffic Insights" },
  { id: "alerts" as View, label: "Alerts", icon: Bell, description: "Incidents" },
  { id: "control" as View, label: "Control", icon: Shield, description: "Blacklist & Zones" },
];

export default function Sidebar({ activeView, onViewChange, alertCount, onHomePage }: SidebarProps) {
  return (
    <aside style={{
      width: 220, minWidth: 220,
      background: "#0C1829",
      display: "flex", flexDirection: "column",
      borderRight: "1px solid rgba(255,255,255,0.06)",
      position: "relative", zIndex: 10,
    }}>
      {/* Brand */}
      <div style={{ padding: "20px 18px 16px", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
        <button
          onClick={onHomePage}
          style={{ background: "none", border: "none", cursor: onHomePage ? "pointer" : "default", padding: 0, width: "100%", textAlign: "left" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 3 }}>
            <div style={{
              width: 28, height: 28,
              background: "linear-gradient(135deg, #2455E8, #4A72F0)",
              borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <Activity size={13} color="#fff" strokeWidth={2.5} />
            </div>
            <span style={{ color: "#fff", fontWeight: 800, fontSize: 15, letterSpacing: "-0.01em", fontFamily: "var(--font-sans)" }}>
              Marg Drashti
            </span>
          </div>
          <div style={{ color: "rgba(255,255,255,0.32)", fontSize: 10, fontWeight: 500, letterSpacing: "0.07em", textTransform: "uppercase", paddingLeft: 37 }}>
            City Surveillance Platform
          </div>
        </button>
      </div>

      {/* Home link */}
      {onHomePage && (
        <div style={{ padding: "10px 10px 0" }}>
          <button
            onClick={onHomePage}
            style={{
              width: "100%", display: "flex", alignItems: "center", gap: 8,
              padding: "7px 10px", borderRadius: 6, border: "none",
              background: "rgba(255,255,255,0.04)", cursor: "pointer",
            }}
            onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.08)")}
            onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}
          >
            <Home size={13} color="rgba(255,255,255,0.4)" />
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", fontFamily: "var(--font-sans)" }}>Home / Landing</span>
          </button>
        </div>
      )}

      {/* Nav label */}
      <div style={{ padding: "16px 18px 7px" }}>
        <span style={{ color: "rgba(255,255,255,0.25)", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" }}>
          Navigation
        </span>
      </div>

      {/* Nav items */}
      <nav style={{ flex: 1, padding: "0 10px" }}>
        {NAV_ITEMS.map(item => {
          const isActive = activeView === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onViewChange(item.id)}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: 10,
                padding: "8px 10px", borderRadius: 7, border: "none", cursor: "pointer",
                marginBottom: 2, background: isActive ? "rgba(36,85,232,0.18)" : "transparent",
                position: "relative", textAlign: "left", transition: "background 0.12s",
              }}
              onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = "rgba(255,255,255,0.05)"; }}
              onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = "transparent"; }}
            >
              {isActive && (
                <div style={{
                  position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)",
                  width: 3, height: 18, background: "#4A72F0", borderRadius: "0 2px 2px 0",
                }} />
              )}
              <div style={{
                width: 30, height: 30, borderRadius: 6,
                background: isActive ? "rgba(36,85,232,0.28)" : "rgba(255,255,255,0.05)",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}>
                <Icon size={13} color={isActive ? "#7AA1F5" : "rgba(255,255,255,0.42)"} strokeWidth={2} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ color: isActive ? "#fff" : "rgba(255,255,255,0.62)", fontSize: 13, fontWeight: isActive ? 700 : 500, fontFamily: "var(--font-sans)" }}>
                    {item.label}
                  </span>
                  {item.id === "alerts" && alertCount > 0 && (
                    <span style={{ background: "#DC2626", color: "#fff", fontSize: 9, fontWeight: 700, borderRadius: 8, padding: "1px 6px" }}>
                      {alertCount}
                    </span>
                  )}
                </div>
                <div style={{ color: "rgba(255,255,255,0.26)", fontSize: 10 }}>{item.description}</div>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Bottom status */}
      <div style={{ padding: "14px 18px", borderTop: "1px solid rgba(255,255,255,0.07)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 6 }}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#22C55E", boxShadow: "0 0 5px #22C55E" }} />
          <span style={{ color: "rgba(255,255,255,0.48)", fontSize: 11, fontWeight: 500 }}>System Operational</span>
        </div>
        <div style={{ color: "rgba(255,255,255,0.22)", fontSize: 10, lineHeight: 1.5 }}>
          21/24 cameras active · Ahmedabad<br />
          BEL ANPR Platform v2.4.1
        </div>
        <div style={{ marginTop: 7, color: "rgba(255,255,255,0.15)", fontSize: 10, fontFamily: "var(--font-mono)" }}>
          Team Vyuh · SIH 2026 · PS 26127
        </div>
      </div>
    </aside>
  );
}
