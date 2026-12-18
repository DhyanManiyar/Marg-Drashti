import { useState, useEffect } from "react"
import { Play, Pause, Search } from "lucide-react"
import LeafletMap from "../components/LeafletMap"
import { defaults, names } from "../services/trajectory"
import { request } from "../services/videoApi"
import {
  search,
  ist,
  type Evidence,
  type RegisteredCamera,
  type Trip,
} from "../services/trajectoryApi"
import TrajectoryFilters, { action, field } from "./TrajectoryFilters"

type Props = { plate?: string; onPlay: (value: Evidence) => void }

export default function RealTrajectory({ plate, onPlay }: Props) {
  const [draft, set] = useState({
    ...defaults,
    plate: plate ?? "",
    mode: "Exact",
  })
  const [query, apply] = useState(draft)
  const [cameras, register] = useState<RegisteredCamera[]>([])
  const [results, show] = useState<Trip[]>([])
  const [selected, choose] = useState("")
  const [error, fail] = useState("")
  const [loading, wait] = useState(true)
  const [page, go] = useState(0)
  const [more, next] = useState(false)
  useEffect(() => {
    const ctrl = new AbortController()
    wait(true)
    fail("")
    show([])
    next(false)
    Promise.all([
      request<{ cameras: RegisteredCamera[] }>("/filters/options", {
        signal: ctrl.signal,
      }),
      search(query, page, ctrl.signal),
    ])
      .then(([options, data]) => {
        if (ctrl.signal.aborted) return
        register(options.cameras)
        show(data.items)
        next(data.more)
        choose(data.items[0]?.plate ?? "")
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(String(e))
      })
      .finally(() => {
        if (!ctrl.signal.aborted) wait(false)
      })
    return () => ctrl.abort()
  }, [query, page])
  const current = results.find((r) => r.plate === selected)
  function run(f: typeof draft) {
    set(f)
    apply({ ...f })
    go(0)
  }
  const chips = Object.entries(query).filter(
    ([k, v]) => k !== "mode" && v.length,
  )
  return (
    <div className="@container flex-1 overflow-auto p-3 text-xs [&_button]:cursor-pointer">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-white p-3">
        <input
          type="search"
          className={field + " flex-1"}
          aria-label="Real plate"
          placeholder="Search approved plates"
          maxLength={24}
          value={draft.plate}
          onChange={(e) => set({ ...draft, plate: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter") run(draft)
          }}
        />
        <select
          className={field}
          aria-label="Match mode"
          value={draft.mode}
          onChange={(e) => set({ ...draft, mode: e.target.value })}
        >
          {["Exact", "Partial", "Similar"].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <TrajectoryFilters
          value={draft}
          apply={run}
          count={chips.length}
          registered={cameras}
        />
        <button className={action} onClick={() => run(draft)}>
          <Search size={14} />
          Search
        </button>
        <button onClick={() => run({ ...defaults, mode: "Exact" })}>
          Reset all
        </button>
        <div className="flex w-full flex-wrap gap-2 text-text-muted">
          {chips.map(([k, v]) => (
            <button
              key={k}
              className="rounded bg-blue-light p-1 text-blue"
              onClick={() => run({ ...query, [k]: Array.isArray(v) ? [] : "" })}
            >
              {names[(k as keyof typeof names)]} ·{" "}
              {k === "cameras"
                ? Array.from(v)
                    .map((id) => cameras.find((c) => c.id === id)?.name)
                    .join(", ")
                : String(v)}{" "}
              ×
            </button>
          ))}
          Approved sightings only · IST ·{" "}
          {query.mode === "Similar"
            ? "One-character candidates are separate journeys."
            : "Select Partial for ? and * wildcards."}
        </div>
      </div>
      {error ? (
        <p role="alert" className="p-6 text-red">
          Real search unavailable. {error}
        </p>
      ) : loading ? (
        <p className="p-6">Searching…</p>
      ) : !current ? (
        <p className="p-6">
          No approved sightings. Register a camera, supply the recording start,
          and review detections in the scanner.
        </p>
      ) : (
        <div className="mt-3 grid items-start gap-3 @min-[800px]:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="overflow-auto rounded-xl border border-border bg-white">
            <div className="flex max-h-[60dvh] overflow-auto @min-[800px]:block">
              {results.map((r) => (
                <button
                  key={r.plate}
                  aria-pressed={r === current}
                  onClick={() => choose(r.plate)}
                  className="block w-full min-w-44 border-b border-border p-4 text-left aria-pressed:bg-blue-light"
                >
                  <strong className="block font-mono text-sm">{r.plate}</strong>
                  {r.matchedIds.length} of {r.sightings.length} sightings
                </button>
              ))}
            </div>
            <div className="flex justify-between p-3">
              <button disabled={!page} onClick={() => go(page - 1)}>
                Previous
              </button>
              Page {page + 1}
              <button disabled={!more} onClick={() => go(page + 1)}>
                Next
              </button>
            </div>
          </aside>
          <Route key={current.plate} trip={current} onPlay={onPlay} />
        </div>
      )}
    </div>
  )
}

function Route({ trip, onPlay }: { trip: Trip; onPlay: Props["onPlay"] }) {
  const [only, toggle] = useState(false)
  const [id, select] = useState(trip.matchedIds[0])
  const [running, play] = useState(false)
  const [rate, speed] = useState(1)
  const entries = only
    ? trip.sightings.filter((v) => trip.matchedIds.includes(v.id))
    : trip.sightings
  const i = Math.max(
    0,
    entries.findIndex((v) => v.id === id),
  )
  const v = entries[i]
  function seek(key: string) {
    play(false)
    select(key)
  }
  useEffect(() => {
    if (!running) return
    if (i === entries.length - 1) {
      play(false)
      return
    }
    const timer = setTimeout(() => select(entries[i + 1].id), 1800 / rate)
    return () => clearTimeout(timer)
  }, [running, i, rate, entries])
  return (
    <article className="min-w-0 overflow-hidden rounded-xl border border-border bg-white">
      <div className="flex flex-wrap justify-between gap-3 p-4">
        <strong className="font-mono text-sm">{trip.plate}</strong>
        <label>
          <input
            type="checkbox"
            checked={only}
            onChange={() => {
              toggle(!only)
              seek(
                !only && !trip.matchedIds.includes(id)
                  ? trip.matchedIds[0]
                  : id,
              )
            }}
          />{" "}
          Matches only
        </label>
      </div>
      <div className="isolate h-[35dvh] min-h-56">
        <LeafletMap
          mode="trajectory"
          visits={entries}
          selectedVisit={v.id}
          selectVisit={seek}
        />
      </div>
      <div className="space-y-3 p-4">
        <p className="text-text-muted">
          Markers are observed camera visits. Dashed lines show sequence, not
          the actual road taken.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={!i} onClick={() => seek(entries[i - 1].id)}>
            Previous visit
          </button>
          <button
            disabled={entries.length < 2}
            className={action}
            onClick={() => {
              if (i === entries.length - 1) select(entries[0].id)
              play(!running)
            }}
          >
            {running ? <Pause size={14} /> : <Play size={14} />}
            {running ? "Pause" : "Play route"}
          </button>
          <button
            disabled={i === entries.length - 1}
            onClick={() => seek(entries[i + 1].id)}
          >
            Next visit
          </button>
          <select
            aria-label="Playback speed"
            onChange={(e) => speed(+e.target.value)}
            value={rate}
          >
            {[0.5, 1, 2, 4].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2 overflow-auto">
          {entries.map((s) => (
            <button
              key={s.id}
              aria-pressed={s.id === v.id}
              onClick={() => seek(s.id)}
              className="shrink-0 rounded-lg border border-border p-2 aria-pressed:bg-blue-light"
            >
              <strong className="block">
                {s.name} {trip.matchedIds.includes(s.id) ? "•" : ""}
              </strong>
              {ist(s.firstUTC)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <img
            className="max-h-20 max-w-32"
            src={v.cropUrl}
            alt="Original plate crop"
          />
          <div>
            <strong>
              {v.name} · {v.area}
            </strong>
            <p>
              {ist(v.firstUTC)} IST · {v.frames} frames · OCR{" "}
              {v.score == null ? "—" : Math.round(v.score * 100) + "%"}
            </p>
          </div>
          <button
            className={action}
            onClick={() => onPlay({ job: v.job, time: v.time })}
          >
            Play source video
          </button>
        </div>
      </div>
    </article>
  )
}
