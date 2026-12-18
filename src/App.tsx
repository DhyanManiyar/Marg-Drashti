import { useState, useEffect, useCallback } from "react";
import Sidebar from "./components/Sidebar";
import TopBar from "./components/TopBar";
import Landing from "./views/Landing";
import LiveMap from "./views/LiveMap";
import TrajectoryQuery from "./views/TrajectoryQuery";
import Analytics from "./views/Analytics";
import Alerts from "./views/Alerts";
import Control from "./views/Control";
import Scanner from "./views/ScannerWorkspace";
import { INITIAL_ALERTS, BLACKLIST } from "./data/mock";
import type { BlacklistEntry, AlertItem } from "./data/mock";
import * as api from "./services/api";

type View = "landing" | "live" | "trajectory" | "analytics" | "alerts" | "control" | "scanner";

const VIEW_TITLES: Record<Exclude<View, "landing">, { title: string; subtitle: string }> = {
  live: { title: "Live Surveillance Map", subtitle: "Real-time ANPR network · Ahmedabad, Gujarat" },
  scanner: { title: "ANPR Scanner", subtitle: "Video analysis and image recognition" },
  trajectory: { title: "Trajectory Query", subtitle: "Search vehicles and replay camera sightings" },
  analytics: { title: "Traffic Analytics", subtitle: "City-wide flow analysis and congestion intelligence" },
  alerts: { title: "Alert Console", subtitle: "Active incidents, resolved events, and anomaly log" },
  control: { title: "Command & Control", subtitle: "Blacklist management, zone enforcement, camera registry" },
};

export default function App() {
  const [view, setView] = useState<View>("landing");
  const [evidence,setEvidence]=useState<import("./services/trajectoryApi").Evidence>()
  const [realPlate,setRealPlate]=useState<string>()
  const [trackPlate, setTrackPlate] = useState<string | null>(null);

  // Blacklist — initialized from localStorage first so user additions persist on refresh
  const [blacklist, setBlacklist] = useState<BlacklistEntry[]>(() => {
    try {
      const saved = localStorage.getItem("marg_drashti_blacklist");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return BLACKLIST;
  });
  const [blacklistLoaded, setBlacklistLoaded] = useState(false);

  // Alerts — loaded from Supabase, falls back to mock
  const [alerts, setAlerts] = useState<AlertItem[]>(INITIAL_ALERTS);

  // Load blacklist from Supabase on mount; fall back to localStorage/mock
  useEffect(() => {
    api.getBlacklist()
      .then(async (entries) => {
        if (entries.length === 0) {
          // If Supabase table exists but empty, seed with current local blacklist or mock
          const current = (() => {
            try {
              const saved = localStorage.getItem("marg_drashti_blacklist");
              if (saved) return JSON.parse(saved);
            } catch {}
            return BLACKLIST;
          })();
          await api.seedBlacklist(current).catch(() => {});
          setBlacklist(current);
          try { localStorage.setItem("marg_drashti_blacklist", JSON.stringify(current)); } catch {}
        } else {
          setBlacklist(entries);
          try { localStorage.setItem("marg_drashti_blacklist", JSON.stringify(entries)); } catch {}
        }
        setBlacklistLoaded(true);
      })
      .catch(() => {
        // Supabase unreachable / no tables created yet — use local storage state
        try {
          const saved = localStorage.getItem("marg_drashti_blacklist");
          if (saved) {
            setBlacklist(JSON.parse(saved));
          } else {
            localStorage.setItem("marg_drashti_blacklist", JSON.stringify(BLACKLIST));
          }
        } catch {}
        setBlacklistLoaded(true);
      });
  }, []);

  // Load alerts from Supabase on mount; seed if empty
  useEffect(() => {
    api.getAlerts()
      .then(async (items) => {
        if (items.length === 0) {
          // Seed with today's mock alerts
          for (const a of INITIAL_ALERTS) {
            await api.addAlert(a).catch(() => {});
          }
          setAlerts(INITIAL_ALERTS);
        } else {
          setAlerts(items);
        }
      })
      .catch(() => {
        // Supabase unreachable — use mock data silently
      });
  }, []);

  const handleAddToBlacklist = useCallback(async (plate: string) => {
    if (blacklist.find(e => e.plate === plate)) return;
    const entry: BlacklistEntry = {
      id: `BL-${String(blacklist.length + 1).padStart(3, "0")}`,
      plate: plate.toUpperCase().trim(),
      reason: "Flagged via ANPR Scanner",
      addedBy: "Current Officer",
      addedAt: new Date().toLocaleString("en-IN"),
      priority: "HIGH",
      lastAlert: null,
      alertCount: 0,
    };
    const updated = [entry, ...blacklist];
    setBlacklist(updated);
    try {
      localStorage.setItem("marg_drashti_blacklist", JSON.stringify(updated));
    } catch {}
    api.addToBlacklist(entry).catch(() => {});
    setView("control");
  }, [blacklist]);

  const handleBlacklistChange = useCallback(async (updated: BlacklistEntry[]) => {
    // Figure out what was removed
    const removedIds = blacklist
      .filter(e => !updated.find(u => u.id === e.id))
      .map(e => e.id);

    setBlacklist(updated);
    try {
      localStorage.setItem("marg_drashti_blacklist", JSON.stringify(updated));
    } catch {}

    // Persist removals to Supabase
    for (const id of removedIds) {
      api.removeFromBlacklist(id).catch(() => {});
    }

    // Persist additions to Supabase
    const addedEntries = updated.filter(u => !blacklist.find(e => e.id === u.id));
    for (const entry of addedEntries) {
      api.addToBlacklist(entry).catch(() => {});
    }
  }, [blacklist]);

  const handleResolveAlert = useCallback(async (id: string) => {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, resolved: true } : a));
    api.resolveAlert(id).catch(() => {});
  }, []);

  const activeAlertCount = alerts.filter(a => !a.resolved).length;

  if (view === "landing") {
    return (
      <><div style={{ display: "flex", flexDirection: "column", height: "100%", fontFamily: "var(--font-sans)" }}>
          <header style={{
            height: 56, background: "#fff", borderBottom: "1px solid #E0E3EA",
            display: "flex", alignItems: "center", padding: "0 32px",
            justifyContent: "space-between", flexShrink: 0,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{
                width: 28, height: 28, background: "linear-gradient(135deg, #2455E8, #4A72F0)",
                borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
              </div>
              <span style={{ fontWeight: 800, fontSize: 16, color: "#0C1829", letterSpacing: "-0.01em" }}>Marg Drashti</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 11, color: "#8C96AA", fontFamily: "var(--font-mono)" }}>BEL · PS 26127 · Team Vyuh</span>
              <button
                onClick={() => setView("live")}
                style={{
                  padding: "7px 18px", background: "#0C1829", color: "#fff",
                  border: "none", borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: "pointer",
                }}
              >
                Launch Platform →
              </button>
            </div>
          </header>
          <Landing onLaunch={() => setView("live")} />
        </div>
      </>
    );
  }

  const { title, subtitle } = VIEW_TITLES[view as Exclude<View, "landing">];

  return (
    <>
      <div style={{ display: "flex", height: "100%", background: "#F4F5F7", fontFamily: "var(--font-sans)" }}>
        <Sidebar
          activeView={view as any}
          onViewChange={(v: any) => setView(v)}
          alertCount={activeAlertCount}
          onHomePage={() => setView("landing")}
        />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
          <TopBar
            title={title}
            subtitle={subtitle}
            alertCount={activeAlertCount}
            onAlertClick={() => setView("alerts")}
          />
          <main style={{ flex: 1, display: "flex", overflow: "hidden" }}>
            {view === "live" && <LiveMap onNavigateToAlerts={() => setView("alerts")} />}
            {view === "scanner" && (
              <Scanner
                evidence={evidence}
                onConsumed={()=>setEvidence(undefined)}
                viewReal={(plate)=>{setRealPlate(plate);setView("trajectory")}}
                blacklist={blacklist}
                onTrackVehicle={(plate) => { setTrackPlate(plate); setView("trajectory"); }}
                onAddToBlacklist={handleAddToBlacklist}
              />
            )}
            {view === "analytics" && <Analytics />}
            {view === "alerts" && (
              <Alerts
                alerts={alerts}
                onResolve={handleResolveAlert}
                onTrackVehicle={(plate) => { setTrackPlate(plate); setView("trajectory"); }}
              />
            )}
            {view === "trajectory" && (
              <TrajectoryQuery
                realPlate={realPlate}
                onClearReal={()=>setRealPlate(undefined)}
                onPlay={value=>{setEvidence(value);setView("scanner")}}
                initialPlate={trackPlate ?? undefined}
                onClearInitialPlate={() => setTrackPlate(null)}
              />
            )}
            {view === "control" && (
              <Control
                blacklist={blacklist}
                blacklistLoaded={blacklistLoaded}
                onBlacklistChange={handleBlacklistChange}
              />
            )}
          </main>
        </div>
      </div>
    </>
  );
}
