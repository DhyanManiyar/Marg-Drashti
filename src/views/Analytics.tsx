import { useState } from "react";
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, PieChart, Pie, Cell,
} from "recharts";
import LeafletMap from "../components/LeafletMap";
import { HOURLY_TRAFFIC, WEEKLY_TREND, OD_FLOWS, CAMERAS, CAMERA_DENSITY, getCameraById } from "../data/mock";
import { TrendingUp, TrendingDown, Activity, AlertTriangle, ArrowRight, Clock, Car, Gauge } from "lucide-react";

type Tab = "overview" | "congestion" | "flow" | "cameras";

function KpiTile({ label, value, unit, trend, trendLabel, color = "#0C1829" }: {
  label: string; value: string | number; unit?: string; trend?: "up" | "down" | "neutral"; trendLabel?: string; color?: string;
}) {
  return (
    <div style={{ background: "#fff", border: "1px solid #E0E3EA", borderRadius: 10, padding: "18px 20px" }}>
      <div style={{ fontSize: 11, color: "#8C96AA", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>{label}</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
        <span style={{ fontSize: 28, fontWeight: 800, color, fontFamily: "var(--font-mono)", letterSpacing: "-0.03em", lineHeight: 1 }}>
          {typeof value === "number" ? value.toLocaleString("en-IN") : value}
        </span>
        {unit && <span style={{ fontSize: 13, color: "#8C96AA", fontWeight: 500 }}>{unit}</span>}
      </div>
      {trendLabel && (
        <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 6 }}>
          {trend === "up" && <TrendingUp size={11} color="#DC2626" />}
          {trend === "down" && <TrendingDown size={11} color="#15803D" />}
          <span style={{ fontSize: 11, color: trend === "up" ? "#DC2626" : trend === "down" ? "#15803D" : "#8C96AA" }}>
            {trendLabel}
          </span>
        </div>
      )}
    </div>
  );
}

const CHART_TOOLTIP_STYLE = {
  background: "#fff",
  border: "1px solid #E0E3EA",
  borderRadius: 6,
  fontSize: 11,
  fontFamily: "var(--font-sans)",
  boxShadow: "0 4px 12px rgba(12,24,41,0.08)",
  color: "#0C1829",
};

export default function Analytics() {
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [selectedHour, setSelectedHour] = useState<string | null>(null);

  const peakRow = HOURLY_TRAFFIC.reduce((max, h) => h.congestionIndex > max.congestionIndex ? h : max, HOURLY_TRAFFIC[0]);
  const totalToday = HOURLY_TRAFFIC.reduce((sum, h) => sum + h.vehicles, 0);
  const avgSpeed = Math.round(HOURLY_TRAFFIC.reduce((sum, h) => sum + h.avgSpeed, 0) / HOURLY_TRAFFIC.length);

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "congestion", label: "Congestion" },
    { id: "flow", label: "Origin–Destination" },
    { id: "cameras", label: "Camera Density Map" },
  ];

  return (
    <div style={{ flex: 1, overflow: "auto", background: "#F4F5F7", padding: "24px" }}>
      {/* KPI row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 14, marginBottom: 24 }}>
        <KpiTile label="Vehicles Today" value={totalToday} trend="up" trendLabel="+8.2% vs. yesterday" color="#2455E8" />
        <KpiTile label="Peak Congestion" value={peakRow.congestionIndex} unit="/100" trend="up" trendLabel={`Peak at ${peakRow.hour}`} color="#DC2626" />
        <KpiTile label="Avg City Speed" value={avgSpeed} unit="km/h" trend="down" trendLabel="−3 km/h vs. last week" />
        <KpiTile label="Active Cameras" value={21} unit="of 24" trendLabel="2 offline, 1 maintenance" />
        <KpiTile label="Blacklist Hits" value={3} trendLabel="Today" color="#B45309" />
      </div>

      {/* Tabs */}
      <div style={{
        background: "#fff", border: "1px solid #E0E3EA", borderRadius: 10,
        overflow: "hidden",
      }}>
        <div style={{ borderBottom: "1px solid #E0E3EA", display: "flex", padding: "0 8px" }}>
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              style={{
                padding: "13px 16px",
                border: "none", background: "none", cursor: "pointer",
                fontSize: 13, fontWeight: activeTab === t.id ? 700 : 500,
                color: activeTab === t.id ? "#0C1829" : "#8C96AA",
                borderBottom: activeTab === t.id ? "2px solid #2455E8" : "2px solid transparent",
                marginBottom: -1,
                transition: "color 0.15s",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ padding: "24px" }}>
          {/* OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              {/* Hourly vehicle volume */}
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>Hourly Vehicle Volume</div>
                <div style={{ fontSize: 12, color: "#8C96AA", marginBottom: 16 }}>Total detections across all cameras, aggregated by hour — today</div>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={HOURLY_TRAFFIC} margin={{ top: 4, right: 4, bottom: 0, left: -10 }}>
                    <defs>
                      <linearGradient id="volumeGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2455E8" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#2455E8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0F1F5" vertical={false} />
                    <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#8C96AA" }} axisLine={false} tickLine={false} interval={2} />
                    <YAxis tick={{ fontSize: 10, fill: "#8C96AA" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ stroke: "#2455E8", strokeWidth: 1, strokeDasharray: "4 2" }} />
                    <Area type="monotone" dataKey="vehicles" stroke="#2455E8" strokeWidth={2} fill="url(#volumeGrad)" dot={false} activeDot={{ r: 4, fill: "#2455E8", stroke: "#fff", strokeWidth: 2 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Weekly trend */}
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>7-Day Volume Trend</div>
                <div style={{ fontSize: 12, color: "#8C96AA", marginBottom: 16 }}>Daily total detections and alert counts — this week</div>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={WEEKLY_TREND} margin={{ top: 4, right: 4, bottom: 0, left: -10 }} barGap={4}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0F1F5" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#8C96AA" }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="vehicles" tick={{ fontSize: 10, fill: "#8C96AA" }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="alerts" orientation="right" tick={{ fontSize: 10, fill: "#8C96AA" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Bar yAxisId="vehicles" dataKey="vehicles" fill="#2455E8" radius={[3, 3, 0, 0]} opacity={0.85} name="Vehicles" />
                    <Bar yAxisId="alerts" dataKey="alerts" fill="#DC2626" radius={[3, 3, 0, 0]} opacity={0.75} name="Alerts" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Rush hour analysis */}
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>Rush Hour Breakdown</div>
                <div style={{ fontSize: 12, color: "#8C96AA", marginBottom: 14 }}>Morning and evening peak windows compared to off-peak baseline.</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 14 }}>
                  {[
                    { label: "Morning Peak", window: "08:00 – 10:00", vehicles: "18,420", avgSpeed: "19 km/h", cong: 88, color: "#DC2626", bg: "#FEF2F2", border: "#FECACA" },
                    { label: "Evening Peak", window: "17:00 – 20:00", vehicles: "21,830", avgSpeed: "17 km/h", cong: 94, color: "#B45309", bg: "#FFFBEB", border: "#FDE68A" },
                    { label: "Off-Peak Avg", window: "10:00 – 17:00", vehicles: "6,240", avgSpeed: "38 km/h", cong: 34, color: "#15803D", bg: "#F0FDF4", border: "#BBF7D0" },
                  ].map(rh => (
                    <div key={rh.label} style={{ background: rh.bg, border: `1px solid ${rh.border}`, borderRadius: 9, padding: "14px 16px" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: rh.color, marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>{rh.label}</div>
                      <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "#5C6880", marginBottom: 10 }}>{rh.window}</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                          <span style={{ fontSize: 10, color: "#5C6880" }}>Vehicles/hr</span>
                          <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color: "#0C1829" }}>{rh.vehicles}</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                          <span style={{ fontSize: 10, color: "#5C6880" }}>Avg Speed</span>
                          <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color: "#0C1829" }}>{rh.avgSpeed}</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                          <span style={{ fontSize: 10, color: "#5C6880" }}>Cong. Index</span>
                          <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color: rh.color }}>{rh.cong}</span>
                        </div>
                      </div>
                      <div style={{ height: 3, background: `${rh.color}22`, borderRadius: 2, marginTop: 8, overflow: "hidden" }}>
                        <div style={{ width: `${rh.cong}%`, height: "100%", background: rh.color, borderRadius: 2 }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Alert type distribution */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 200px", gap: 20, alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>Alert Type Distribution — Today</div>
                  <div style={{ fontSize: 12, color: "#8C96AA", marginBottom: 14 }}>Breakdown of alert triggers across the detection network.</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {[
                      { type: "Blacklist Hit", count: 3, total: 18, color: "#DC2626" },
                      { type: "Speed Violation", count: 7, total: 18, color: "#B45309" },
                      { type: "Loitering", count: 2, total: 18, color: "#6D28D9" },
                      { type: "Zone Intrusion", count: 4, total: 18, color: "#0369A1" },
                      { type: "Anomaly", count: 2, total: 18, color: "#8C96AA" },
                    ].map(at => (
                      <div key={at.type} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ width: 8, height: 8, borderRadius: "50%", background: at.color, flexShrink: 0 }} />
                        <span style={{ fontSize: 12, color: "#5C6880", width: 120 }}>{at.type}</span>
                        <div style={{ flex: 1, height: 4, background: "#E0E3EA", borderRadius: 2, overflow: "hidden" }}>
                          <div style={{ width: `${(at.count / at.total) * 100}%`, height: "100%", background: at.color, borderRadius: 2 }} />
                        </div>
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color: "#0C1829", width: 20, textAlign: "right" }}>{at.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie data={[
                        { name: "Blacklist", value: 3 },
                        { name: "Speed", value: 7 },
                        { name: "Loiter", value: 2 },
                        { name: "Zone", value: 4 },
                        { name: "Anomaly", value: 2 },
                      ]} cx="50%" cy="50%" innerRadius={52} outerRadius={76} paddingAngle={3} dataKey="value">
                        {["#DC2626","#B45309","#6D28D9","#0369A1","#8C96AA"].map((c, i) => <Cell key={i} fill={c} />)}
                      </Pie>
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* CONGESTION TAB */}
          {activeTab === "congestion" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>Congestion Index by Hour</div>
                <div style={{ fontSize: 12, color: "#8C96AA", marginBottom: 16 }}>City-wide congestion index (0 = free flow, 100 = gridlock) — today. Reference line marks critical threshold (75).</div>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={HOURLY_TRAFFIC} margin={{ top: 4, right: 4, bottom: 0, left: -10 }}>
                    <defs>
                      <linearGradient id="congGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#DC2626" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#DC2626" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0F1F5" vertical={false} />
                    <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#8C96AA" }} axisLine={false} tickLine={false} interval={2} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#8C96AA" }} axisLine={false} tickLine={false} />
                    <ReferenceLine y={75} stroke="#DC2626" strokeDasharray="6 3" strokeOpacity={0.5} label={{ value: "Critical (75)", fontSize: 9, fill: "#DC2626", position: "right" }} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ stroke: "#DC2626", strokeWidth: 1, strokeDasharray: "4 2" }} />
                    <Area type="monotone" dataKey="congestionIndex" stroke="#DC2626" strokeWidth={2} fill="url(#congGrad)" dot={false} activeDot={{ r: 4, fill: "#DC2626", stroke: "#fff", strokeWidth: 2 }} name="Congestion Index" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>Average Speed by Hour</div>
                <div style={{ fontSize: 12, color: "#8C96AA", marginBottom: 16 }}>Mean vehicle speed (km/h) across all road segments — today.</div>
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={HOURLY_TRAFFIC} margin={{ top: 4, right: 4, bottom: 0, left: -10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0F1F5" vertical={false} />
                    <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#8C96AA" }} axisLine={false} tickLine={false} interval={2} />
                    <YAxis domain={[0, 80]} tick={{ fontSize: 10, fill: "#8C96AA" }} axisLine={false} tickLine={false} />
                    <ReferenceLine y={30} stroke="#B45309" strokeDasharray="5 3" strokeOpacity={0.4} label={{ value: "Slow (<30)", fontSize: 9, fill: "#B45309", position: "right" }} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => [`${v} km/h`, "Avg Speed"]} />
                    <Line type="monotone" dataKey="avgSpeed" stroke="#15803D" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: "#15803D", stroke: "#fff", strokeWidth: 2 }} name="Avg Speed (km/h)" />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Speed by segment */}
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>Speed by Road Segment — Current</div>
                <div style={{ fontSize: 12, color: "#8C96AA", marginBottom: 14 }}>Average speed across key Ahmedabad arterials measured in the last 5 minutes.</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 4 }}>
                  {[
                    { road: "SG Highway (N)", speed: 18, limit: 60, status: "critical" },
                    { road: "CG Road", speed: 21, limit: 50, status: "critical" },
                    { road: "Sarkhej–Gandhi Hwy", speed: 26, limit: 60, status: "slow" },
                    { road: "NH-48 Chandkheda", speed: 31, limit: 80, status: "slow" },
                    { road: "Satellite Road", speed: 34, limit: 60, status: "slow" },
                    { road: "Vastrapur Lake Rd", speed: 38, limit: 50, status: "moderate" },
                    { road: "Naroda Road", speed: 42, limit: 60, status: "moderate" },
                    { road: "Shilaj–Bopal Rd", speed: 51, limit: 60, status: "free" },
                    { road: "Vatva GIDC Rd", speed: 56, limit: 80, status: "free" },
                  ].map(seg => (
                    <div key={seg.road} style={{ background: "#F8F9FB", border: "1px solid #E0E3EA", borderRadius: 7, padding: "10px 12px" }}>
                      <div style={{ fontSize: 11, fontWeight: 600, color: "#0C1829", marginBottom: 5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{seg.road}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{ flex: 1, height: 4, background: "#E0E3EA", borderRadius: 2, overflow: "hidden" }}>
                          <div style={{
                            width: `${(seg.speed / seg.limit) * 100}%`, height: "100%", borderRadius: 2,
                            background: seg.status === "critical" ? "#DC2626" : seg.status === "slow" ? "#B45309" : seg.status === "moderate" ? "#F59E0B" : "#22C55E",
                          }} />
                        </div>
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 800, flexShrink: 0, color: seg.status === "critical" ? "#DC2626" : seg.status === "slow" ? "#B45309" : seg.status === "moderate" ? "#B45309" : "#15803D" }}>
                          {seg.speed}
                        </span>
                        <span style={{ fontSize: 9, color: "#8C96AA", flexShrink: 0 }}>/{seg.limit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottleneck table */}
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 12 }}>Congestion Bottlenecks — Right Now</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {[
                    { road: "Hebbal Flyover → Airport Road", index: 94, delta: "+12 vs 1h ago" },
                    { road: "MG Road / Brigade Road", index: 89, delta: "+4 vs 1h ago" },
                    { road: "Koramangala 80 Ft Road", index: 88, delta: "+7 vs 1h ago" },
                    { road: "Indiranagar 100 Feet Road", index: 74, delta: "−2 vs 1h ago" },
                    { road: "Mysore Road Toll", index: 77, delta: "+3 vs 1h ago" },
                  ].map((b, i) => (
                    <div key={i} style={{
                      display: "flex", alignItems: "center", gap: 14,
                      background: "#F8F9FB", border: "1px solid #E0E3EA", borderRadius: 7, padding: "10px 14px",
                    }}>
                      <div style={{ width: 20, height: 20, borderRadius: 5, background: b.index >= 90 ? "#FEF2F2" : "#FFFBEB", border: `1px solid ${b.index >= 90 ? "#FECACA" : "#FDE68A"}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ fontSize: 9, fontWeight: 800, color: b.index >= 90 ? "#DC2626" : "#B45309" }}>{i + 1}</span>
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "#0C1829" }}>{b.road}</div>
                        <div style={{ fontSize: 11, color: "#8C96AA" }}>{b.delta}</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontFamily: "var(--font-mono)", fontSize: 14, fontWeight: 800, color: b.index >= 90 ? "#DC2626" : "#B45309" }}>
                          {b.index}
                        </div>
                        <div style={{ fontSize: 10, color: "#8C96AA" }}>/ 100</div>
                      </div>
                      <div style={{ width: 80, height: 4, background: "#E0E3EA", borderRadius: 2, overflow: "hidden" }}>
                        <div style={{ width: `${b.index}%`, height: "100%", background: b.index >= 90 ? "#DC2626" : "#B45309", borderRadius: 2 }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* OD FLOW TAB */}
          {activeTab === "flow" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>Top Origin–Destination Pairs</div>
                <div style={{ fontSize: 12, color: "#8C96AA", marginBottom: 16 }}>
                  Most-travelled camera-to-camera routes, by detection volume — today. Ranked by total vehicle count.
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {OD_FLOWS.map((flow, i) => {
                    const fromCam = getCameraById(flow.from);
                    const toCam = getCameraById(flow.to);
                    const maxCount = OD_FLOWS[0].count;
                    return (
                      <div key={i} style={{
                        background: "#F8F9FB", border: "1px solid #E0E3EA", borderRadius: 8, padding: "12px 16px",
                        display: "grid", gridTemplateColumns: "1fr auto 1fr auto 120px", alignItems: "center", gap: 12,
                      }}>
                        <div>
                          <div style={{ fontSize: 9, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>From</div>
                          <div style={{ fontSize: 12, fontWeight: 600, color: "#0C1829" }}>{fromCam?.name ?? flow.from}</div>
                        </div>
                        <ArrowRight size={14} color="#C8CDD9" />
                        <div>
                          <div style={{ fontSize: 9, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>To</div>
                          <div style={{ fontSize: 12, fontWeight: 600, color: "#0C1829" }}>{toCam?.name ?? flow.to}</div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontFamily: "var(--font-mono)", fontSize: 15, fontWeight: 800, color: "#2455E8" }}>
                            {flow.count.toLocaleString("en-IN")}
                          </div>
                          <div style={{ fontSize: 10, color: "#8C96AA" }}>vehicles</div>
                        </div>
                        <div>
                          <div style={{ height: 4, background: "#E0E3EA", borderRadius: 2, overflow: "hidden" }}>
                            <div style={{ width: `${(flow.count / maxCount) * 100}%`, height: "100%", background: "#2455E8", borderRadius: 2 }} />
                          </div>
                          <div style={{ fontSize: 9, color: "#8C96AA", marginTop: 3, textAlign: "right" }}>
                            {Math.round((flow.count / maxCount) * 100)}% of top
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>OD Flow Volume Chart</div>
                <div style={{ fontSize: 12, color: "#8C96AA", marginBottom: 16 }}>Bar comparison of top 8 OD pairs by vehicle count.</div>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart
                    data={OD_FLOWS.map(f => ({
                      pair: `${f.from.replace("CAM-", "")}→${f.to.replace("CAM-", "")}`,
                      count: f.count,
                    }))}
                    margin={{ top: 4, right: 4, bottom: 0, left: -10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0F1F5" vertical={false} />
                    <XAxis dataKey="pair" tick={{ fontSize: 10, fill: "#8C96AA" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#8C96AA" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Bar dataKey="count" fill="#2455E8" radius={[3, 3, 0, 0]} opacity={0.85} name="Vehicles" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* CAMERA DENSITY TAB */}
          {activeTab === "cameras" && (
            <div style={{ display: "flex", gap: 20 }}>
              {/* Map */}
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>Traffic Density Map — Ahmedabad</div>
                <div style={{ fontSize: 12, color: "#8C96AA", marginBottom: 12 }}>
                  Colour overlay shows real-time vehicle density at each camera. Click any node for details.
                </div>
                <div style={{ height: 460, borderRadius: 8, overflow: "hidden", border: "1px solid #E0E3EA" }}>
                  <LeafletMap mode="analytics" showDensity={true} />
                </div>
                {/* Legend */}
                <div style={{ marginTop: 10, display: "flex", gap: 12, alignItems: "center" }}>
                  {[
                    { label: "Low (<30)", color: "rgba(34,197,94,0.5)" },
                    { label: "Moderate (30–55)", color: "rgba(234,179,8,0.6)" },
                    { label: "High (55–75)", color: "rgba(249,115,22,0.6)" },
                    { label: "Critical (>75)", color: "rgba(220,38,38,0.65)" },
                  ].map(l => (
                    <div key={l.label} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                      <div style={{ width: 10, height: 10, borderRadius: "50%", background: l.color }} />
                      <span style={{ fontSize: 10, color: "#5C6880" }}>{l.label}</span>
                    </div>
                  ))}
                </div>
              </div>
              {/* Camera ranking table */}
              <div style={{ width: 240 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 12 }}>Top Camera Nodes</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                  {[...CAMERAS].sort((a, b) => b.detectionCount - a.detectionCount).map((cam, i) => {
                    const d = CAMERA_DENSITY[cam.id] ?? 0;
                    return (
                      <div key={cam.id} style={{
                        background: "#F8F9FB", border: "1px solid #E0E3EA", borderRadius: 6,
                        padding: "8px 10px", display: "flex", alignItems: "center", gap: 8,
                        opacity: cam.status === "offline" ? 0.5 : 1,
                      }}>
                        <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, fontWeight: 700, color: "#8C96AA", width: 16 }}>{i + 1}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 11, fontWeight: 600, color: "#0C1829", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cam.name}</div>
                          <div style={{ height: 3, background: "#E0E3EA", borderRadius: 2, marginTop: 3, overflow: "hidden" }}>
                            <div style={{ width: `${d}%`, height: "100%", background: d > 75 ? "#DC2626" : d > 50 ? "#F97316" : "#22C55E", borderRadius: 2 }} />
                          </div>
                        </div>
                        <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color: cam.status === "offline" ? "#8C96AA" : "#2455E8", flexShrink: 0 }}>
                          {cam.status === "offline" ? "—" : (cam.detectionCount / 1000).toFixed(1) + "k"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
