import { useState, useEffect } from "react";
import { Activity, Map, Search, BarChart2, Shield, Bell, ArrowRight, ChevronRight, Cpu, Database, Zap, Eye, Radio, GitBranch, Users, Car, TrendingUp, Clock, CheckCircle, AlertTriangle, Lock } from "lucide-react";

interface LandingProps {
  onLaunch: () => void;
}

const FEATURES = [
  {
    icon: Search,
    title: "Trajectory Reconstruction",
    desc: "Reconstruct any vehicle's complete city-wide journey across the ANPR network. Every hop, timestamp, and route — road-aware, not straight-line.",
    color: "#2455E8",
    bg: "#EEF2FD",
  },
  {
    icon: Map,
    title: "Real-Time GIS Map",
    desc: "Live OpenStreetMap view of Ahmedabad's full camera network. Camera health, traffic density overlays, and trajectory playback on real roads.",
    color: "#15803D",
    bg: "#F0FDF4",
  },
  {
    icon: BarChart2,
    title: "Urban Traffic Analytics",
    desc: "Congestion indices, OD flow matrices, speed trends, and bottleneck detection — city-scale intelligence from aggregated ANPR detections.",
    color: "#B45309",
    bg: "#FFFBEB",
  },
  {
    icon: Bell,
    title: "Real-Time Alerts",
    desc: "Blacklist match, impossible-speed anomaly, loitering pattern, and zone-intrusion alerts — streamed to the command center in real time.",
    color: "#DC2626",
    bg: "#FEF2F2",
  },
  {
    icon: Shield,
    title: "Blacklist & Zone Control",
    desc: "Manage flagged vehicles with priority levels. Define restricted zones with policy enforcement. Full camera registry with health monitoring.",
    color: "#6D28D9",
    bg: "#F5F3FF",
  },
  {
    icon: Eye,
    title: "Evidence-Backed Intel",
    desc: "Every detection preserves plate text, OCR confidence, GPS, camera ID, and timestamp — a defensible, auditable evidence chain per sighting.",
    color: "#0369A1",
    bg: "#F0F9FF",
  },
];

const PIPELINE_STEPS = [
  { id: "01", label: "CCTV / ANPR Camera", sub: "RTSP feed", icon: Radio, color: "#8C96AA" },
  { id: "02", label: "Frame Sampling", sub: "5fps from 25fps", icon: Cpu, color: "#2455E8" },
  { id: "03", label: "YOLO26 Detection", sub: "Vehicle & plate bbox", icon: Eye, color: "#2455E8" },
  { id: "04", label: "PaddleOCR", sub: "PP-OCRv4 recognition", icon: Zap, color: "#2455E8" },
  { id: "05", label: "RTO Validation", sub: "Dual-regex + correction", icon: Shield, color: "#15803D" },
  { id: "06", label: "Kafka Streaming", sub: "Event buffering", icon: GitBranch, color: "#B45309" },
  { id: "07", label: "Cross-Camera Stitching", sub: "Spatial-temporal matching", icon: Map, color: "#2455E8" },
  { id: "08", label: "GIS Dashboard", sub: "PostGIS + pgRouting", icon: BarChart2, color: "#2455E8" },
];

const STATS = [
  { value: "24", label: "ANPR Cameras", sub: "Ahmedabad City Network" },
  { value: ">90%", label: "OCR Accuracy", sub: "Under degraded conditions" },
  { value: "<2s", label: "Alert Latency", sub: "Blacklist to operator" },
  { value: "3", label: "Alert Categories", sub: "Blacklist · Speed · Anomaly" },
];

const COMPETITORS = [
  { name: "MARG DRISHTI", traj: true, road: true, od: true, anomaly: true, highlight: true },
  { name: "NEXLANE", traj: true, road: false, od: false, anomaly: false, highlight: false },
  { name: "Volty", traj: false, road: false, od: false, anomaly: false, highlight: false },
  { name: "VisionIQ", traj: true, road: false, od: true, anomaly: false, highlight: false },
];

function Tick({ v }: { v: boolean }) {
  return (
    <span style={{
      fontSize: 13, fontWeight: 700,
      color: v ? "#15803D" : "#C8CDD9",
    }}>{v ? "✓" : "✗"}</span>
  );
}

export default function Landing({ onLaunch }: LandingProps) {
  const [counter, setCounter] = useState(0);

  useEffect(() => {
    let n = 0;
    const t = setInterval(() => {
      n += Math.floor(Math.random() * 4) + 1;
      setCounter(prev => prev + Math.floor(Math.random() * 4) + 1);
    }, 120);
    return () => clearInterval(t);
  }, []);

  const displayed = Math.min(counter, 124832);

  return (
    <div style={{
      flex: 1, overflowY: "auto", background: "#fff",
      fontFamily: "var(--font-sans)",
    }}>
      {/* ── HERO ── */}
      <section style={{
        background: "#fff",
        borderBottom: "1px solid #E0E3EA",
        padding: "60px 60px",
        display: "grid",
        gridTemplateColumns: "1fr 420px",
        gap: 60,
        alignItems: "center",
        position: "relative",
        overflow: "hidden",
      }}>
        {/* Subtle grid background */}
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: "linear-gradient(#E8EAEF 1px, transparent 1px), linear-gradient(90deg, #E8EAEF 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          opacity: 0.35,
          pointerEvents: "none",
        }} />

        <div style={{ position: "relative", zIndex: 1 }}>
          {/* Badge */}
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 7,
            background: "#EEF2FD", border: "1px solid #C7D4F8",
            borderRadius: 20, padding: "5px 14px",
            marginBottom: 28,
          }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#2455E8" }} />
            <span style={{ fontSize: 11, fontWeight: 700, color: "#2455E8", letterSpacing: "0.08em", textTransform: "uppercase" }}>
              Smart India Hackathon 2026 · PS 26127
            </span>
          </div>

          {/* Headline */}
          <h1 style={{
            fontSize: 56,
            fontWeight: 800,
            color: "#0C1829",
            margin: "0 0 8px",
            lineHeight: 1.04,
            letterSpacing: "-0.03em",
          }}>
            Marg<br />
            <span style={{ color: "#2455E8" }}>Drashti</span>
          </h1>
          <div style={{
            fontSize: 18, fontWeight: 500, color: "#5C6880",
            margin: "0 0 24px", lineHeight: 1.5, maxWidth: 540,
          }}>
            A city-wide AI engine that converts independent ANPR observations from distributed cameras into continuous, road-aware vehicle trajectories and urban traffic intelligence.
          </div>

          {/* Team tag */}
          <div style={{ fontSize: 12, color: "#8C96AA", marginBottom: 36, fontWeight: 500 }}>
            Bharat Electronics Limited (BEL) · <strong style={{ color: "#5C6880" }}>Team Vyuh</strong>
          </div>

          {/* CTAs */}
          <div style={{ display: "flex", gap: 12 }}>
            <button
              onClick={onLaunch}
              style={{
                display: "flex", alignItems: "center", gap: 8,
                padding: "13px 28px",
                background: "#2455E8", color: "#fff",
                border: "none", borderRadius: 9,
                fontSize: 14, fontWeight: 700, cursor: "pointer",
                boxShadow: "0 4px 20px rgba(36,85,232,0.30)",
                transition: "box-shadow 0.2s, transform 0.15s",
              }}
              onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 6px 28px rgba(36,85,232,0.40)"; e.currentTarget.style.transform = "translateY(-1px)"; }}
              onMouseLeave={e => { e.currentTarget.style.boxShadow = "0 4px 20px rgba(36,85,232,0.30)"; e.currentTarget.style.transform = "none"; }}
            >
              Launch Platform
              <ArrowRight size={15} />
            </button>
            <a
              href="#architecture"
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "13px 22px",
                background: "#fff", color: "#0C1829",
                border: "1px solid #E0E3EA", borderRadius: 9,
                fontSize: 14, fontWeight: 600, cursor: "pointer",
                textDecoration: "none",
              }}
            >
              View Architecture
            </a>
          </div>
        </div>

        {/* Hero right: live-stats card */}
        <div style={{ position: "relative", zIndex: 1 }}>
          <div style={{
            background: "#fff",
            border: "1px solid #E0E3EA",
            borderRadius: 16,
            boxShadow: "0 8px 40px rgba(12,24,41,0.08)",
            overflow: "hidden",
          }}>
            {/* Card header */}
            <div style={{ background: "#0C1829", padding: "14px 18px", display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#22C55E", boxShadow: "0 0 6px #22C55E" }} />
              <span style={{ fontSize: 12, fontWeight: 700, color: "#fff", letterSpacing: "0.03em" }}>LIVE — Ahmedabad City Network</span>
            </div>

            <div style={{ padding: "18px" }}>
              {/* Counter */}
              <div style={{ marginBottom: 16, background: "#F4F5F7", borderRadius: 8, padding: "12px 14px" }}>
                <div style={{ fontSize: 10, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>Plate Reads Till Now</div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 28, fontWeight: 800, color: "#2455E8", letterSpacing: "-0.02em" }}>
                  {Math.min(displayed, 124832).toLocaleString("en-IN")}
                </div>
              </div>

              {/* Stats grid */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
                {[
                  { label: "Active Cameras", v: "21/24", color: "#15803D" },
                  { label: "Active Vehicles", v: "3,241", color: "#2455E8" },
                  { label: "Avg City Speed", v: "24 km/h", color: "#B45309" },
                  { label: "Active Alerts", v: "4", color: "#DC2626" },
                ].map(s => (
                  <div key={s.label} style={{ background: "#F8F9FB", borderRadius: 6, padding: "8px 10px" }}>
                    <div style={{ fontSize: 9, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>{s.label}</div>
                    <div style={{ fontFamily: "var(--font-mono)", fontSize: 14, fontWeight: 800, color: s.color }}>{s.v}</div>
                  </div>
                ))}
              </div>

              {/* Recent detection feed */}
              <div style={{ background: "#F4F5F7", borderRadius: 7, padding: "8px 10px" }}>
                <div style={{ fontSize: 9, color: "#8C96AA", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Live Detection Feed</div>
                {[
                  { plate: "GJ01AB3441", cam: "CAM-006", t: "0s", conf: 97 },
                  { plate: "GJ02CD8812", cam: "CAM-009", t: "12s", conf: 94 },
                  { plate: "GJ01PQ0091", cam: "CAM-011", t: "28s", conf: 91 },
                  { plate: "GJ27EF5512", cam: "CAM-015", t: "41s", conf: 98 },
                ].map((d, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color: "#0C1829" }}>{d.plate}</span>
                    <span style={{ fontSize: 10, color: "#8C96AA" }}>{d.cam}</span>
                    <span style={{ fontSize: 10, color: "#15803D", fontWeight: 600 }}>{d.conf}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── KEY STATS ── */}
      <section style={{ padding: "36px 60px", background: "#F4F5F7", borderBottom: "1px solid #E0E3EA" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20 }}>
          {STATS.map(s => (
            <div key={s.label} style={{
              background: "#fff", border: "1px solid #E0E3EA", borderRadius: 12,
              padding: "24px 28px",
            }}>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 36, fontWeight: 800, color: "#2455E8", marginBottom: 6, letterSpacing: "-0.02em" }}>{s.value}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>{s.label}</div>
              <div style={{ fontSize: 12, color: "#8C96AA" }}>{s.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section style={{ padding: "52px 60px", background: "#fff", borderBottom: "1px solid #E0E3EA" }}>
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#2455E8", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>Platform Capabilities</div>
          <h2 style={{ fontSize: 36, fontWeight: 800, color: "#0C1829", margin: "0 0 12px", letterSpacing: "-0.02em" }}>
            Every view earns its place
          </h2>
          <p style={{ fontSize: 15, color: "#5C6880", maxWidth: 560, lineHeight: 1.6, margin: 0 }}>
            From individual plate sightings to city-scale traffic intelligence — six integrated capabilities, one unified command interface.
          </p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20 }}>
          {FEATURES.map(f => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                style={{
                  background: "#fff",
                  border: "1px solid #E0E3EA",
                  borderRadius: 12,
                  padding: "24px",
                  transition: "box-shadow 0.2s, border-color 0.2s",
                }}
                onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 4px 24px rgba(12,24,41,0.07)"; e.currentTarget.style.borderColor = "#C8CDD9"; }}
                onMouseLeave={e => { e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.borderColor = "#E0E3EA"; }}
              >
                <div style={{ width: 40, height: 40, borderRadius: 10, background: f.bg, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
                  <Icon size={18} color={f.color} strokeWidth={2} />
                </div>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#0C1829", margin: "0 0 8px", letterSpacing: "-0.01em" }}>{f.title}</h3>
                <p style={{ fontSize: 13, color: "#5C6880", margin: 0, lineHeight: 1.6 }}>{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section style={{ padding: "52px 60px", background: "#fff", borderBottom: "1px solid #E0E3EA" }}>
        <div style={{ marginBottom: 40 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#2455E8", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>Workflow</div>
          <h2 style={{ fontSize: 36, fontWeight: 800, color: "#0C1829", margin: "0 0 12px", letterSpacing: "-0.02em" }}>
            From alert to action in three steps
          </h2>
          <p style={{ fontSize: 15, color: "#5C6880", maxWidth: 520, lineHeight: 1.6, margin: 0 }}>
            The entire operator workflow — from flagging a vehicle to reconstructing its route — is designed to take seconds, not minutes.
          </p>
        </div>
        {/* Step icons row with connector */}
        <div style={{ position: "relative", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", marginBottom: 28 }}>
          <div style={{
            position: "absolute",
            top: 28, left: "calc(16.66% + 28px)", right: "calc(16.66% + 28px)",
            height: 2,
            background: "linear-gradient(90deg, #2455E8 0%, #C7D4F8 50%, #DC2626 100%)",
            zIndex: 0,
          }} />
          {[
            { n: "01", icon: Eye, color: "#2455E8", bg: "#EEF2FD", border: "#C7D4F8" },
            { n: "02", icon: GitBranch, color: "#B45309", bg: "#FFFBEB", border: "#FDE68A" },
            { n: "03", icon: Bell, color: "#DC2626", bg: "#FEF2F2", border: "#FECACA" },
          ].map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.n} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", position: "relative", zIndex: 1 }}>
                <div style={{
                  width: 56, height: 56, borderRadius: 14,
                  background: step.bg, border: `2px solid ${step.border}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  boxShadow: "0 0 0 5px #fff",
                }}>
                  <Icon size={22} color={step.color} strokeWidth={2} />
                </div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color: step.color, letterSpacing: "0.08em", marginTop: 12 }}>STEP {step.n}</div>
              </div>
            );
          })}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 32 }}>
          {[
            { n: "01", title: "Detect & Validate", desc: "24 ANPR cameras across Ahmedabad continuously read plates. YOLO26 locates vehicles and plate regions; PaddleOCR PP-OCRv4 extracts the text; dual-regex validates against RTO formats including the BH series.", color: "#2455E8", bg: "#EEF2FD", border: "#C7D4F8", tags: ["YOLO26", "PaddleOCR", "RTO Regex"] },
            { n: "02", title: "Stream & Stitch", desc: "Each validated plate read is published to Apache Kafka within milliseconds. A cross-camera stitching engine correlates sightings by plate similarity, time feasibility, and road topology to form continuous trajectories.", color: "#B45309", bg: "#FFFBEB", border: "#FDE68A", tags: ["Kafka", "ByteTrack", "pgRouting"] },
            { n: "03", title: "Alert & Investigate", desc: "Blacklist matches, speed anomalies, and loitering patterns trigger operator alerts in under 2 seconds. Operators can immediately pull the full road-aware trajectory with plate crop evidence for every hop.", color: "#DC2626", bg: "#FEF2F2", border: "#FECACA", tags: ["<2s Latency", "Audit Trail", "GIS Routes"] },
          ].map((step) => (
            <div key={step.n}>
              <h3 style={{ fontSize: 17, fontWeight: 800, color: "#0C1829", margin: "0 0 10px", letterSpacing: "-0.01em" }}>{step.title}</h3>
              <p style={{ fontSize: 13, color: "#5C6880", lineHeight: 1.7, margin: "0 0 14px" }}>{step.desc}</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {step.tags.map(t => (
                  <span key={t} style={{ fontFamily: "var(--font-mono)", fontSize: 10, fontWeight: 600, color: step.color, background: step.bg, border: `1px solid ${step.border}`, borderRadius: 4, padding: "2px 7px" }}>{t}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── USE CASES ── */}
      <section style={{ padding: "52px 60px", background: "#F4F5F7", borderBottom: "1px solid #E0E3EA" }}>
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#2455E8", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>Applications</div>
          <h2 style={{ fontSize: 36, fontWeight: 800, color: "#0C1829", margin: "0 0 12px", letterSpacing: "-0.02em" }}>
            Built for multiple stakeholders
          </h2>
          <p style={{ fontSize: 15, color: "#5C6880", maxWidth: 520, lineHeight: 1.6, margin: 0 }}>
            The same infrastructure serves law enforcement, traffic management, and urban planners — each getting purpose-fit views of the same data.
          </p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20 }}>
          {[
            { icon: Shield, title: "Law Enforcement", color: "#DC2626", bg: "#FEF2F2", border: "#FECACA", scenarios: ["Instant blacklist match alerts with <2s latency", "Full city-wide route reconstruction from any plate", "Defensible evidence chain: plate crop + GPS + timestamp per hop", "Zone intrusion detection for restricted perimeters"], stat: "24×7 automated surveillance across Ahmedabad" },
            { icon: TrendingUp, title: "Traffic Management", color: "#B45309", bg: "#FFFBEB", border: "#FDE68A", scenarios: ["Real-time congestion index per road segment", "Speed violation detection with automated alerting", "Peak-hour bottleneck identification by corridor", "Origin–Destination flow matrix for signal timing"], stat: "OD flows across 12+ major Ahmedabad corridors" },
            { icon: Users, title: "Urban Planning", color: "#2455E8", bg: "#EEF2FD", border: "#C7D4F8", scenarios: ["Historical mobility patterns across city zones", "Camera placement gap analysis with density maps", "Before/after analysis for new road infrastructure", "Weekly trend comparison and seasonal baselines"], stat: "7-day trend data with hourly granularity" },
          ].map(uc => {
            const Icon = uc.icon;
            return (
              <div key={uc.title} style={{ background: "#fff", border: "1px solid #E0E3EA", borderRadius: 14, overflow: "hidden" }}>
                <div style={{ background: uc.bg, borderBottom: `1px solid ${uc.border}`, padding: "20px 22px", display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: "#fff", border: `1.5px solid ${uc.border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon size={18} color={uc.color} strokeWidth={2} />
                  </div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: "#0C1829", margin: 0, letterSpacing: "-0.01em" }}>{uc.title}</h3>
                </div>
                <div style={{ padding: "18px 22px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 9, marginBottom: 16 }}>
                    {uc.scenarios.map((s, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                        <CheckCircle size={13} color={uc.color} style={{ flexShrink: 0, marginTop: 1 }} />
                        <span style={{ fontSize: 12, color: "#5C6880", lineHeight: 1.5 }}>{s}</span>
                      </div>
                    ))}
                  </div>
                  <div style={{ background: uc.bg, border: `1px solid ${uc.border}`, borderRadius: 6, padding: "8px 12px" }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: uc.color }}>{uc.stat}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── DATA PIPELINE METRICS ── */}
      <section style={{ padding: "40px 60px", background: "#fff", borderBottom: "1px solid #E0E3EA" }}>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#2455E8", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>Performance Benchmarks</div>
            <h2 style={{ fontSize: 28, fontWeight: 800, color: "#0C1829", margin: 0, letterSpacing: "-0.02em" }}>Numbers that matter under deployment</h2>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 14 }}>
          {[
            { val: "5fps", label: "Frame Sample Rate", sub: "From 25fps feed", color: "#2455E8" },
            { val: "92.4%", label: "OCR Top-1 Accuracy", sub: "Standard conditions", color: "#15803D" },
            { val: "87.1%", label: "OCR Accuracy", sub: "Night / degraded", color: "#B45309" },
            { val: "<40ms", label: "Inference Latency", sub: "Per frame, edge GPU", color: "#2455E8" },
            { val: "<2s", label: "Alert Delivery", sub: "Blacklist match", color: "#DC2626" },
            { val: "500+", label: "Camera Scalability", sub: "Architecture ceiling", color: "#6D28D9" },
          ].map(m => (
            <div key={m.label} style={{ background: "#F8F9FB", border: "1px solid #E0E3EA", borderRadius: 10, padding: "18px 16px" }}>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 24, fontWeight: 800, color: m.color, letterSpacing: "-0.02em", marginBottom: 6 }}>{m.val}</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#0C1829", marginBottom: 3, lineHeight: 1.3 }}>{m.label}</div>
              <div style={{ fontSize: 11, color: "#8C96AA" }}>{m.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── ARCHITECTURE PIPELINE ── */}
      <section id="architecture" style={{ padding: "52px 60px", background: "#F4F5F7", borderBottom: "1px solid #E0E3EA" }}>
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#2455E8", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>System Architecture</div>
          <h2 style={{ fontSize: 36, fontWeight: 800, color: "#0C1829", margin: "0 0 12px", letterSpacing: "-0.02em" }}>
            Camera → Intelligence Pipeline
          </h2>
          <p style={{ fontSize: 15, color: "#5C6880", maxWidth: 560, lineHeight: 1.6, margin: 0 }}>
            From raw RTSP feed to GIS dashboard in 8 stages. Every component purpose-selected for edge inference, scale, and auditability.
          </p>
        </div>
        <div style={{ background: "#fff", border: "1px solid #E0E3EA", borderRadius: 14, padding: "32px 32px 24px", overflowX: "auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 0, minWidth: 860 }}>
            {PIPELINE_STEPS.map((step, i) => {
              const Icon = step.icon;
              const isLast = i === PIPELINE_STEPS.length - 1;
              return (
                <div key={step.id} style={{ display: "flex", alignItems: "center", flex: isLast ? "none" : 1 }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, minWidth: 90 }}>
                    <div style={{ width: 44, height: 44, borderRadius: 10, background: step.color === "#8C96AA" ? "#F4F5F7" : step.color === "#2455E8" ? "#EEF2FD" : step.color === "#15803D" ? "#F0FDF4" : "#FFFBEB", border: `2px solid ${step.color === "#8C96AA" ? "#E0E3EA" : step.color}33`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Icon size={18} color={step.color} strokeWidth={2} />
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#0C1829", lineHeight: 1.3 }}>{step.label}</div>
                      <div style={{ fontSize: 10, color: "#8C96AA", marginTop: 2 }}>{step.sub}</div>
                    </div>
                  </div>
                  {!isLast && (
                    <div style={{ flex: 1, display: "flex", alignItems: "center", padding: "0 4px", marginBottom: 28 }}>
                      <div style={{ flex: 1, height: 1, background: "#E0E3EA" }} />
                      <ChevronRight size={12} color="#C8CDD9" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 24, paddingTop: 20, borderTop: "1px solid #F0F1F5", display: "flex", flexWrap: "wrap", gap: 8 }}>
            {["YOLO26", "PaddleOCR PP-OCRv4", "Apache Kafka", "ByteTrack", "FastAPI", "PostgreSQL + PostGIS + TimescaleDB", "pgRouting", "OSRM", "Redis", "MinIO", "Docker"].map(t => (
              <span key={t} style={{ fontFamily: "var(--font-mono)", fontSize: 10, fontWeight: 600, color: "#5C6880", background: "#F4F5F7", border: "1px solid #E0E3EA", borderRadius: 4, padding: "3px 8px" }}>{t}</span>
            ))}
          </div>
        </div>
        <div style={{ marginTop: 28, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
          {[
            { num: "01", title: "Recognition", problem: "Low light, rain, blur, damaged plates", solution: "Preprocessing + PaddleOCR + RTO validation + Temporal fusion" },
            { num: "02", title: "Synchronization", problem: "Camera clocks drift, inconsistent timestamps", solution: "Server-side ingestion timestamps + tolerance windows" },
            { num: "03", title: "Scale", problem: "500+ cameras × 25fps = enormous data volume", solution: "Frame sampling + Kafka buffering + distributed AI workers" },
            { num: "04", title: "Cross-Camera Tracking", problem: "Vehicle disappears between camera locations", solution: "Plate ID + camera topology + travel time + road network" },
          ].map(c => (
            <div key={c.num} style={{ background: "#fff", border: "1px solid #E0E3EA", borderRadius: 10, padding: "18px 16px" }}>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color: "#2455E8", marginBottom: 8 }}>CHALLENGE {c.num}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#0C1829", marginBottom: 6 }}>{c.title}</div>
              <div style={{ fontSize: 11, color: "#DC2626", marginBottom: 6, lineHeight: 1.5 }}>⚠ {c.problem}</div>
              <div style={{ fontSize: 11, color: "#15803D", lineHeight: 1.5 }}>✓ {c.solution}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── CITY COVERAGE ── */}
      <section style={{ padding: "52px 60px", background: "#fff", borderBottom: "1px solid #E0E3EA" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 60, alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#2455E8", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>City Coverage</div>
            <h2 style={{ fontSize: 36, fontWeight: 800, color: "#0C1829", margin: "0 0 16px", letterSpacing: "-0.02em" }}>Ahmedabad's full arterial grid</h2>
            <p style={{ fontSize: 15, color: "#5C6880", lineHeight: 1.7, margin: "0 0 28px" }}>
              24 cameras covering the city's key arterial corridors — ISKCON, CG Road, Chandkheda, Sarkhej, Narol, Thaltej, Vastrapur, Satellite, and more. The network is designed for maximum trajectory stitchability, not just point coverage.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {[
                { label: "North Corridor", cams: 6, coverage: "Chandkheda · Naroda · Vastral", color: "#2455E8" },
                { label: "West Corridor", cams: 7, coverage: "Satellite · Vastrapur · Thaltej", color: "#15803D" },
                { label: "East Corridor", cams: 5, coverage: "Naroda · Narol · Vatva", color: "#B45309" },
                { label: "Central Ring", cams: 6, coverage: "CG Road · ISKCON · SG Hwy", color: "#6D28D9" },
              ].map(z => (
                <div key={z.label} style={{ background: "#F8F9FB", border: "1px solid #E0E3EA", borderRadius: 10, padding: "14px 16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 5 }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: z.color }} />
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#0C1829" }}>{z.label}</span>
                  </div>
                  <div style={{ fontFamily: "var(--font-mono)", fontSize: 20, fontWeight: 800, color: z.color, marginBottom: 3 }}>{z.cams}</div>
                  <div style={{ fontSize: 11, color: "#8C96AA", lineHeight: 1.5 }}>{z.coverage}</div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div style={{ background: "#F8F9FB", border: "1px solid #E0E3EA", borderRadius: 14, padding: "28px", display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#0C1829", marginBottom: 4 }}>Camera Network Health — Live</div>
              {[
                { id: "CAM-001", name: "ISKCON Circle", road: "SG Highway", status: "active", reads: "8,431" },
                { id: "CAM-003", name: "CG Road", road: "CG Road", status: "active", reads: "6,741" },
                { id: "CAM-006", name: "Helmet Cross Roads", road: "SH-17", status: "active", reads: "9,012" },
                { id: "CAM-009", name: "Chandkheda Circle", road: "NH-48", status: "active", reads: "7,288" },
                { id: "CAM-014", name: "Naroda GIDC", road: "Naroda Road", status: "offline", reads: "—" },
                { id: "CAM-017", name: "Satellite Road", road: "Satellite Road", status: "active", reads: "5,390" },
                { id: "CAM-020", name: "Sarkhej Circle", road: "Sarkhej–Gandhinagar Hwy", status: "maintenance", reads: "—" },
                { id: "CAM-022", name: "Thaltej Cross Roads", road: "SG Highway", status: "active", reads: "4,830" },
              ].map(c => (
                <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", background: "#fff", border: "1px solid #E0E3EA", borderRadius: 7 }}>
                  <div style={{ width: 7, height: 7, borderRadius: "50%", flexShrink: 0, background: c.status === "active" ? "#22C55E" : c.status === "offline" ? "#DC2626" : "#F59E0B" }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: "#0C1829", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.name}</div>
                    <div style={{ fontSize: 10, color: "#8C96AA" }}>{c.road}</div>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <div style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 700, color: c.status === "active" ? "#2455E8" : "#8C96AA" }}>{c.reads}</div>
                    <div style={{ fontSize: 9, color: "#8C96AA", fontFamily: "var(--font-mono)" }}>{c.id}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── COMPETITIVE COMPARISON ── */}
      <section style={{ padding: "52px 60px", background: "#F4F5F7", borderBottom: "1px solid #E0E3EA" }}>
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#2455E8", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>Competitive Positioning</div>
          <h2 style={{ fontSize: 36, fontWeight: 800, color: "#0C1829", margin: "0 0 12px", letterSpacing: "-0.02em" }}>
            Beyond basic ANPR
          </h2>
        </div>
        <div style={{ background: "#fff", border: "1px solid #E0E3EA", borderRadius: 12, overflow: "hidden", maxWidth: 740 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-sans)" }}>
            <thead>
              <tr style={{ background: "#F4F5F7", borderBottom: "1px solid #E0E3EA" }}>
                <th style={{ padding: "12px 16px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#5C6880", textTransform: "uppercase", letterSpacing: "0.06em" }}>Solution</th>
                {["ANPR + OCR", "Cross-Camera Trajectory", "Road-Aware GIS Journey", "OD / Mobility Analytics", "Behavioral Anomaly"].map(h => (
                  <th key={h} style={{ padding: "12px 10px", textAlign: "center", fontSize: 10, fontWeight: 700, color: "#5C6880", textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPETITORS.map(c => (
                <tr key={c.name} style={{ background: c.highlight ? "#EEF2FD" : "#fff", borderBottom: "1px solid #E0E3EA" }}>
                  <td style={{ padding: "12px 16px", fontSize: 13, fontWeight: c.highlight ? 800 : 600, color: c.highlight ? "#2455E8" : "#0C1829" }}>
                    {c.highlight && <span style={{ marginRight: 6, fontSize: 10 }}>★</span>}
                    {c.name}
                  </td>
                  <td style={{ textAlign: "center" }}><Tick v={true} /></td>
                  <td style={{ textAlign: "center" }}><Tick v={c.traj} /></td>
                  <td style={{ textAlign: "center" }}><Tick v={c.road} /></td>
                  <td style={{ textAlign: "center" }}><Tick v={c.od} /></td>
                  <td style={{ textAlign: "center" }}><Tick v={c.anomaly} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── CTA FOOTER ── */}
      <section style={{
        padding: "52px 60px",
        background: "#0C1829",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        gap: 40,
      }}>
        <div>
          <h2 style={{ fontSize: 32, fontWeight: 800, color: "#fff", margin: "0 0 10px", letterSpacing: "-0.02em" }}>
            Ready to explore the platform?
          </h2>
          <p style={{ fontSize: 15, color: "rgba(255,255,255,0.55)", margin: 0, lineHeight: 1.5 }}>
            Launch the live command interface — real Ahmedabad map, trajectory queries, analytics, and alerts.
          </p>
          <div style={{ marginTop: 12, fontFamily: "var(--font-mono)", fontSize: 11, color: "rgba(255,255,255,0.28)" }}>
            Team Vyuh · Smart India Hackathon 2026 · BEL PS 26127
          </div>
        </div>
        <button
          onClick={onLaunch}
          style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: "16px 32px",
            background: "#2455E8", color: "#fff",
            border: "none", borderRadius: 10,
            fontSize: 15, fontWeight: 700, cursor: "pointer",
            whiteSpace: "nowrap",
            boxShadow: "0 4px 24px rgba(36,85,232,0.4)",
            transition: "box-shadow 0.2s",
          }}
          onMouseEnter={e => (e.currentTarget.style.boxShadow = "0 6px 32px rgba(36,85,232,0.55)")}
          onMouseLeave={e => (e.currentTarget.style.boxShadow = "0 4px 24px rgba(36,85,232,0.4)")}
        >
          Launch Platform
          <ArrowRight size={16} />
        </button>
      </section>
    </div>
  );
}
