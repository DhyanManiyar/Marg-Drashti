import RealTrajectory from "./RealTrajectory"
import TrajectoryFilters, { action, field } from "./TrajectoryFilters"
import {
  defaults,
  findJourneys,
  sampleJourneys,
  names,
  type Journey,
  type Sighting,
  type Filters,
} from "../services/trajectory"
import { useState, useEffect, useRef } from "react"
import LeafletMap from "../components/LeafletMap"
import { getCameraById } from "../data/mock"
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  X,
  Search,
  AlertTriangle,
  Clock,
  MapPin,
  Camera,
  Gauge,
  Route,
  ChevronDown,
  ChevronUp,
  Users,
  Zap,
  Eye,
} from "lucide-react"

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

export default function TrajectoryQuery(props:TrajectoryQueryProps & {
 realPlate?:string;onClearReal:()=>void;onPlay:(v:import('../services/trajectoryApi').Evidence)=>void
}){
 const [initial]=useState(props.realPlate)
 const [real,mode]=useState(!!initial)
 useEffect(()=>{if(props.realPlate)props.onClearReal()},[props.realPlate,props.onClearReal])
 return <div className="flex min-w-0 flex-1 flex-col">
 <div className="flex gap-2 border-b border-border bg-white px-4 py-2 text-xs font-bold">
 {['Demo','Real'].map((label,i)=><button key={label} aria-pressed={real===!!i} className="cursor-pointer rounded-lg px-4 py-2 aria-pressed:bg-blue-light aria-pressed:text-blue" onClick={()=>mode(!!i)}>{label}</button>)}
 </div>
 {real?<RealTrajectory plate={initial} onPlay={props.onPlay}/>:<Demo {...props}/>}</div>
}

function Demo({
  initialPlate,
  onClearInitialPlate,
}: TrajectoryQueryProps) {
  const [data] = useState(sampleJourneys)
  const [applied, setApplied] = useState<Filters>({
    ...defaults,
    plate: initialPlate ?? "",
    mode: initialPlate ? "Exact" : "Partial",
  })
  const [draft, setDraft] = useState(applied)
  const [selected, setSelected] = useState("")
  const [sort, setSort] = useState("Best match")
  const [revision, refresh] = useState(0)
  useEffect(() => {
    if (initialPlate) onClearInitialPlate?.()
  }, [initialPlate, onClearInitialPlate])
  const results = findJourneys(data, applied)
  if (sort === "Most sightings")
    results.sort((a, b) => b.matches.length - a.matches.length)
  if (sort === "Latest")
    results.sort((a, b) =>
      when(b.matches[b.matches.length - 1]).localeCompare(
        when(a.matches[a.matches.length - 1]),
      ),
    )
  const result = results.find((r) => r.vehicle.plate === selected) ?? results[0]
  function apply(f: Filters) {
    setDraft(f)
    setApplied(f)
    setSelected("")
    refresh((n) => n + 1)
  }
  const chips = (Object.keys(applied) as Array<keyof Filters>).flatMap((k) => {
    const v = applied[k]
    if (k === "mode" || !v.length) return []
    return (Array.isArray(v) ? v : [v]).map((text) => ({ k, text }))
  })
  return (
    <section className="@container flex-1 min-w-0 overflow-y-auto p-4 text-xs [&_button]:cursor-pointer [&_button:disabled]:cursor-default [&_button:disabled]:opacity-40">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-white p-3">
        <label
          className={
            field +
            " flex flex-1 basis-48 items-center gap-2 focus-within:border-blue"
          }
        >
          <Search size={16} className="text-text-muted" />
          <input
            onKeyDown={(e) => {
              if (e.key === "Enter") apply(draft)
            }}
            type="search"
            list="demo-plates"
            aria-label="Number plate"
            className="w-full min-w-0 uppercase outline-none placeholder:normal-case"
            placeholder="Plate or partial number"
            maxLength={24}
            value={draft.plate}
            onChange={(e) => setDraft({ ...draft, plate: e.target.value })}
          />
        </label>
        <datalist id="demo-plates">
          {data.map((v) => (
            <option key={v.plate} value={v.plate} />
          ))}
        </datalist>
        <select
          className={field}
          aria-label="Match mode"
          value={draft.mode}
          onChange={(e) => setDraft({ ...draft, mode: e.target.value })}
        >
          {["Partial", "Exact", "Similar"].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <TrajectoryFilters
          value={draft}
          apply={apply}
          count={chips.filter((c) => c.k !== "plate").length}
        />
        <button onClick={() => apply(draft)} className={action}>
          <Search size={14} />
          Search
        </button>
        <button
          type="button"
          className="px-2 font-semibold text-text-muted"
          onClick={() => apply(defaults)}
        >
          Reset all
        </button>
        <div className="flex w-full flex-wrap items-center gap-2 text-[11px] text-text-muted">
          {chips.map(({ k, text }) => (
            <button
              type="button"
              className="flex items-center gap-1 rounded-full bg-blue-light px-2.5 py-1 font-semibold text-blue"
              key={k + text}
              onClick={() => {
                const v = applied[k]
                apply({
                  ...applied,
                  [k]: Array.isArray(v) ? v.filter((x) => x !== text) : "",
                })
              }}
            >
              {k === "plate" ? applied.mode : names[k]} · {text}
              <X size={12} />
            </button>
          ))}
          {draft.mode === "Similar"
            ? "Same length, up to one different character. Verify each match."
            : draft.mode === "Partial"
              ? "Use ? for one character or * for several, e.g. GJ01??4821."
              : "Full registration required for plate matching."}
          <span className="ml-auto">Demo data · Sample dates in IST</span>
        </div>
      </div>
      {!result ? (
        <div className="mt-4 rounded-xl border border-border bg-white p-10 text-center">
          <h2 className="mb-2 text-base font-bold">No matching sightings</h2>Try
          a wider time window or remove a filter.{" "}
          <button
            className="font-bold text-blue"
            onClick={() => apply(defaults)}
          >
            Show all vehicles
          </button>
        </div>
      ) : (
        <div className="mt-4 grid items-start gap-4 @min-[820px]:grid-cols-[285px_minmax(0,1fr)]">
          <aside className="min-w-0 overflow-hidden rounded-xl border border-border bg-white">
            <header className="flex items-center justify-between p-3">
              <strong aria-live="polite">
                {results.length} vehicle{results.length !== 1 ? "s" : ""}
              </strong>
              <select
                aria-label="Sort results"
                className="text-text-muted"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option>Best match</option>
                <option>Latest</option>
                <option>Most sightings</option>
              </select>
            </header>
            <div className="flex max-h-[65dvh] overflow-auto @min-[820px]:block">
              {results.map(({ vehicle: v, matches }) => {
                const last = matches[matches.length - 1]
                return (
                  <button
                    key={v.plate}
                    aria-pressed={result.vehicle === v}
                    className="block w-full min-w-52 shrink-0 border-t border-border p-3 text-left hover:bg-surface aria-pressed:bg-blue-light aria-pressed:shadow-[inset_3px_0_#2455e8]"
                    onClick={() => setSelected(v.plate)}
                  >
                    <span className="flex items-center justify-between">
                      <strong className="font-mono text-sm">{v.plate}</strong>
                      {v.blacklisted && (
                        <span className="text-[10px] font-bold text-red">
                          Flagged
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block text-text-muted">
                      {v.color} · {v.make}
                    </span>
                    <span className="mt-2 block text-[11px] text-text-muted">
                      <b className="text-blue">
                        {matches.length} of {v.trajectory.length}
                      </b>{" "}
                      · {last.date.slice(5)} {last.timestamp}
                    </span>
                  </button>
                )
              })}
            </div>
          </aside>
          <JourneyView key={revision + result.vehicle.plate} {...result} />
        </div>
      )}
    </section>
  )
}

function when(h: Sighting) {
  return h.date + " " + h.timestamp
}

function JourneyView({
  vehicle,
  matches,
}: {
  vehicle: Journey
  matches: Sighting[]
}) {
  const [only, filter] = useState(false)
  const [index, seek] = useState(vehicle.trajectory.indexOf(matches[0]))
  const [playing, play] = useState(false)
  const [rate, speed] = useState(1)
  const hops = only ? matches : vehicle.trajectory
  const hop = hops[index]
  const timeline = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const bar = timeline.current
    const button = bar?.children[index]
    if (bar && button instanceof HTMLElement)
      bar.scrollLeft = button.offsetLeft - (bar.clientWidth - button.offsetWidth) / 2
  }, [index, only])
  const last = hops.length - 1
  function go(i: number) {
    play(false)
    seek(i)
  }
  useEffect(() => {
    if (!playing) return
    if (index >= last) {
      play(false)
      return
    }
    const timer = setTimeout(() => seek(index + 1), 1800 / rate)
    return () => clearTimeout(timer)
  }, [index, playing, last, rate])
  return (
    <article className="min-w-0 overflow-hidden rounded-xl border border-border bg-white">
      <header className="flex flex-wrap items-center gap-2 p-3.5">
        <Route size={18} className="text-blue" />
        <strong className="font-mono text-sm">{vehicle.plate}</strong>
        <span className="text-text-muted">
          {vehicle.make} · {vehicle.type}
        </span>
        <label className="ml-auto flex items-center gap-2 font-semibold">
          <input
            type="checkbox"
            className="accent-blue"
            checked={only}
            onChange={(e) => {
              const next = e.target.checked
              filter(next)
              go(
                Math.max(0, (next ? matches : vehicle.trajectory).indexOf(hop)),
              )
            }}
          />
          Matches only
        </label>
      </header>
      <div className="relative isolate h-[clamp(220px,39dvh,520px)]">
        <LeafletMap
          mode="trajectory"
          selectedPlate={vehicle.plate}
          trajectoryHops={hops}
          highlightCameraId={hop.cameraId}
          vehicleInfo={vehicle}
          onCameraClick={(cam) => {
            const i = hops.findIndex((h) => h.cameraId === cam.id)
            if (i >= 0) go(i)
          }}
        />
      </div>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <MapPin size={15} className="text-blue" />
          <strong>{getCameraById(hop.cameraId)?.name}</strong>
          <span className="text-text-muted">
            {hop.cameraId} · {hop.direction}
          </span>
          <span className="ml-auto font-mono">{when(hop)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-text-muted">
          <button
            aria-label="Previous sighting"
            disabled={!index}
            onClick={() => go(index - 1)}
          >
            <SkipBack size={16} />
          </button>
          <button
            disabled={!last}
            className={action}
            onClick={() => {
              if (index === last) seek(0)
              play(!playing)
            }}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? "Pause" : "Play route"}
          </button>
          <button
            aria-label="Next sighting"
            disabled={index === last}
            onClick={() => go(index + 1)}
          >
            <SkipForward size={16} />
          </button>
          <select
            value={rate}
            aria-label="Playback speed"
            onChange={(e) => speed(+e.target.value)}
          >
            {[0.5, 1, 2, 4].map((n) => (
              <option value={n} key={n}>
                {n}×
              </option>
            ))}
          </select>
          <span className="ml-auto">
            Sighting {index + 1} / {hops.length} · Plate score{" "}
            {Math.round(hop.plateScore * 100)}%
          </span>
        </div>
        <div ref={timeline} className="relative flex overflow-auto pb-1">
          {hops.map((h, i) => (
            <button
              key={i}
              onClick={() => go(i)}
              aria-pressed={i === index}
              className="min-w-[76px] flex-1 rounded-lg py-2 text-center font-mono text-[11px] text-text-muted hover:bg-surface aria-pressed:bg-blue-light aria-pressed:text-blue"
            >
              <span className="flex items-center">
                <span className="h-0.5 flex-1 bg-border" />
                <span
                  className={
                    "size-3 rounded-full " +
                    (i === index
                      ? "bg-navy ring-4 ring-blue/20"
                      : matches.includes(h)
                        ? "bg-blue"
                        : "bg-border-strong")
                  }
                />
                <span className="h-0.5 flex-1 bg-border" />
              </span>
              <strong className="mt-2 block">{h.timestamp}</strong>
              {h.cameraId}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-text-muted">
          Dark dot marks selection. Blue dots mark other matches. Lines connect camera observations. Playback
          steps through sightings at equal intervals.
        </p>
        <HopCard
          key={vehicle.trajectory.indexOf(hop)}
          hop={hop}
          camera={getCameraById(hop.cameraId)}
          index={index}
          isSelected
          onClick={() => go(index)}
          cropUrl={
            CROP_IMAGES[vehicle.trajectory.indexOf(hop) % CROP_IMAGES.length]
          }
        />
      </div>
      <details className="border-t border-border">
        <summary className="cursor-pointer p-4 font-semibold">
          Full journey summary, flags & co-sightings
        </summary>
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
      </details>
    </article>
  )
}
