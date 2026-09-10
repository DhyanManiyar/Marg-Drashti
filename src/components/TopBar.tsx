import { Bell, Clock, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { LIVE_STATS } from "../data/mock";

interface TopBarProps {
  title: string;
  subtitle?: string;
  alertCount: number;
  onAlertClick: () => void;
}

export default function TopBar({ title, subtitle, alertCount, onAlertClick }: TopBarProps) {
  const [time, setTime] = useState(new Date());
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 800);
  };

  const pad = (n: number) => String(n).padStart(2, "0");
  const timeStr = `${pad(time.getHours())}:${pad(time.getMinutes())}:${pad(time.getSeconds())}`;
  const dateStr = time.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });

  return (
    <header style={{
      height: 56,
      background: "#fff",
      borderBottom: "1px solid #E0E3EA",
      display: "flex",
      alignItems: "center",
      padding: "0 24px",
      gap: 16,
      flexShrink: 0,
    }}>
      {/* Title */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
          <h1 style={{ fontSize: 15, fontWeight: 700, color: "#0C1829", margin: 0, letterSpacing: "-0.01em" }}>
            {title}
          </h1>
          {subtitle && (
            <span style={{ fontSize: 12, color: "#8C96AA", fontWeight: 400 }}>
              {subtitle}
            </span>
          )}
        </div>
      </div>

      {/* KPI pills */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 6, padding: "4px 10px" }}>
          <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#22C55E" }} />
          <span style={{ fontSize: 11, fontWeight: 600, color: "#15803D" }}>{LIVE_STATS.activeCameras} Active</span>
        </div>
        {LIVE_STATS.offlineCameras > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 6, padding: "4px 10px" }}>
            <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#DC2626" }} />
            <span style={{ fontSize: 11, fontWeight: 600, color: "#DC2626" }}>{LIVE_STATS.offlineCameras} Offline</span>
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 6, background: "#F4F5F7", border: "1px solid #E0E3EA", borderRadius: 6, padding: "4px 10px" }}>
          <span style={{ fontSize: 11, fontWeight: 500, color: "#5C6880", fontFamily: "var(--font-mono)" }}>
            {LIVE_STATS.totalDetectionsToday.toLocaleString("en-IN")} reads today
          </span>
        </div>
      </div>

      {/* Divider */}
      <div style={{ width: 1, height: 20, background: "#E0E3EA" }} />

      {/* Clock */}
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <Clock size={12} color="#8C96AA" />
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#0C1829", fontFamily: "var(--font-mono)", letterSpacing: "0.02em" }}>
            {timeStr}
          </div>
          <div style={{ fontSize: 10, color: "#8C96AA" }}>{dateStr}</div>
        </div>
      </div>

      {/* Refresh */}
      <button
        onClick={handleRefresh}
        style={{
          width: 32, height: 32, borderRadius: 6, border: "1px solid #E0E3EA",
          background: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
        }}
        title="Refresh data"
      >
        <RefreshCw size={13} color="#5C6880" style={{ transition: "transform 0.6s", transform: refreshing ? "rotate(360deg)" : "none" }} />
      </button>

      {/* Alerts bell */}
      <button
        onClick={onAlertClick}
        style={{
          position: "relative",
          width: 32, height: 32, borderRadius: 6,
          border: alertCount > 0 ? "1px solid #FECACA" : "1px solid #E0E3EA",
          background: alertCount > 0 ? "#FEF2F2" : "#fff",
          cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
        }}
        title="View alerts"
      >
        <Bell size={13} color={alertCount > 0 ? "#DC2626" : "#5C6880"} />
        {alertCount > 0 && (
          <span style={{
            position: "absolute", top: -4, right: -4,
            width: 16, height: 16, borderRadius: "50%",
            background: "#DC2626", color: "#fff",
            fontSize: 9, fontWeight: 700,
            display: "flex", alignItems: "center", justifyContent: "center",
            border: "2px solid #fff",
          }}>
            {alertCount}
          </span>
        )}
      </button>
    </header>
  );
}
