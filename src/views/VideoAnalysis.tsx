import { useEffect, useRef, useState, useMemo } from "react"
import {
  ScanLine,
  Search,
  Download,
  Film,
  Clock3,
  Focus,
  TriangleAlert,
} from "lucide-react"
import {
  replay,
  mergeRows,
  groupRows,
  type Detection,
  type VideoSource,
} from "../services/videoAnalysis"
import crops from "../data/traffic-crops.jpg"

function stamp(t: number) {
  return new Date(t * 1000).toISOString().slice(t >= 3600 ? 11 : 14, 23)
}

function score(n: number | null) {
  return n === null ? "—" : (100 * n).toFixed(1) + "%"
}

function Crop({ row }: { row: Detection }) {
  const n = row.tile
  return (
    <div
      className="h-10 w-20 shrink-0 rounded-md bg-navy bg-contain bg-center bg-no-repeat"
      style={
        n != null
          ? {
              backgroundImage: "url(" + crops + ")",
              backgroundSize: "1600% 4100%",
              backgroundPosition:
                ((n % 16) * 100) / 15 +
                "% " +
                (Math.floor(n / 16) * 100) / 40 +
                "%",
            }
          : row.cropUrl
            ? { backgroundImage: "url(" + row.cropUrl + ")" }
            : {}
      }
    />
  )
}

function download(rows: Detection[]) {
  const fields = [
    "frame",
    "time",
    "plate",
    "raw",
    "detConf",
    "ocrConf",
    "valid",
  ] as const
  const csv = [
    fields.join(","),
    ...rows.map((row) =>
      fields
        .map((k) => {
          const value = String(row[k] ?? "").replace(/^[=+@\-]/, "'$&")
          return '"' + value.replace(/"/g, '""') + '"'
        })
        .join(","),
    ),
  ].join("\r\n")
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
  const a = document.createElement("a")
  a.href = url
  a.download = "plate-detections.csv"
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function VideoAnalysis({
  file,
  remote,
}: {
  file?: File
  remote?: VideoSource
}) {
  const [local, setLocal] = useState<VideoSource>()
  useEffect(() => {
    if (!file) {
      setLocal(undefined)
      return
    }
    const url = URL.createObjectURL(file)
    setLocal({ name: file.name, url, width: 0, height: 0, fps: 0 })
    return () => URL.revokeObjectURL(url)
  }, [file])
  const source = file ? local : (remote ?? replay)
  return source ? <Session key={source.url} source={source} /> : null
}

function Session({ source }: { source: VideoSource }) {
  const video = useRef<HTMLVideoElement>(null)
  const [rows, setRows] = useState<Detection[]>([])
  const [time, setTime] = useState(0)
  const [selected, select] = useState<string>()
  const [query, search] = useState("")
  const [mode, setMode] = useState("Grouped")
  const [boxes, toggleBoxes] = useState(true)
  const [all, setAll] = useState(!!source.id)
  const [error, setError] = useState("")
  const [streamError, streamFail] = useState("")
  const [limit, setLimit] = useState(60)
  const list = useRef<HTMLDivElement>(null)
  const saved = source === replay
  useEffect(
    () =>
      source.subscribe?.(
        (batch) => setRows((prev) => mergeRows(prev, batch)),
        streamFail,
      ),
    [source],
  )
  useEffect(() => {
    const el = video.current!
    if (!source.fps || !el.requestVideoFrameCallback) return
    let id: number
    function tick(_: number, meta: VideoFrameCallbackMetadata) {
      setTime(meta.mediaTime)
      id = el.requestVideoFrameCallback(tick)
    }
    id = el.requestVideoFrameCallback(tick)
    return () => el.cancelVideoFrameCallback(id)
  }, [source])
  useEffect(() => {
    setLimit(60)
    list.current?.scrollTo(0, 0)
  }, [mode, query, all])
  const frame = Math.floor(time * source.fps + 0.001)
  const seen = useMemo(
    () => (all ? rows : rows.filter((d) => d.time <= time + 0.0001)),
    [rows, time, all],
  )
  const grouped = useMemo(() => groupRows(seen), [seen])
  const review = seen.filter((d) => !d.valid)
  const shown = (
    mode === "Grouped"
      ? grouped
      : (mode === "Review" ? review : seen)
          .map((best) => ({ best, count: 1 }))
          .reverse()
  )
    .filter(({ best: d }) =>
      ([d.plate, d.raw].join(" ") || "")
        .toUpperCase()
        .includes(query.trim().toUpperCase()),
    )
  const current = rows.filter(
    (r) =>
      time + 0.0001 >= r.time &&
      time + 0.0001 < (r.endTime ?? r.time + 1 / source.fps),
  )
  const active = current.find((r) => r.id === selected) ?? current[0]
  function seek(d: Detection) {
    const el = video.current!
    el.pause()
    el.currentTime = d.time + 0.0005
    setTime(d.time)
    select(d.id)
  }
  const card = "rounded-2xl border border-border bg-white shadow-sm"
  return (
    <div className="@container min-w-0 min-h-80 flex-1 overflow-auto p-4 text-xs text-navy">
      <div className="mx-auto grid max-w-[1660px] items-start gap-4 @min-[900px]:grid-cols-[minmax(0,1fr)_minmax(340px,34%)]">
        <div className="min-w-0 space-y-4">
          <div className={card + " overflow-hidden"}>
            <div className="flex items-center gap-2.5 px-4 py-3.5">
              <Film size={18} className="text-blue" />
              <strong className="truncate text-sm">{source.name}</strong>
              <span className="ml-auto shrink-0 rounded-md bg-blue-light px-2 py-1 font-semibold text-blue">
                {saved
                  ? "Demo replay"
                  : source.id
                    ? "Analysis"
                    : "Local preview"}
              </span>
            </div>
            <div className="relative bg-navy">
              <video
                ref={video}
                controls
                playsInline
                muted
                preload="auto"
                className="block w-full"
                src={source.url}
                onLoadedMetadata={(e) => {
                  if (source.initialTime != null)
                    e.currentTarget.currentTime = source.initialTime + 0.0005
                  else if (saved || source.id === "saved")
                    e.currentTarget.currentTime = 3.4
                }}
                onTimeUpdate={(e) => {
                  if (
                    !source.fps ||
                    !("requestVideoFrameCallback" in HTMLVideoElement.prototype)
                  )
                    setTime(e.currentTarget.currentTime)
                }}
                onError={() =>
                  setError(
                    "Video unavailable. Try a browser-compatible MP4 or WebM file.",
                  )
                }
              />
              {boxes &&
                current.map((d) => {
                  const [x, y, a, b] = d.bbox
                  return (
                    <button
                      key={d.id}
                      aria-label={"Inspect " + d.id}
                      title={d.plate ?? "Unreadable"}
                      onClick={() => seek(d)}
                      className={
                        "absolute cursor-pointer rounded-sm border-2 " +
                        (active === d ? "border-yellow-300" : "border-white")
                      }
                      style={{
                        left: (x / source.width) * 100 + "%",
                        top: (y / source.height) * 100 + "%",
                        width: ((a - x) / source.width) * 100 + "%",
                        height: ((b - y) / source.height) * 100 + "%",
                      }}
                    />
                  )
                })}
            </div>
            {streamError && (
              <p className="p-3 text-red" role="alert">
                {streamError}
              </p>
            )}
            {error && (
              <p role="alert" className="p-4 text-red">
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-text-muted">
              <Clock3 size={15} />
              <span className="font-mono">{stamp(time)}</span>
              {source.id && (
                <label>
                  <input
                    type="checkbox"
                    checked={boxes}
                    onChange={(e) => toggleBoxes(e.target.checked)}
                  />{" "}
                  Plate boxes · {source.width}×{source.height}
                </label>
              )}
              {saved && (
                <>
                  <span>
                    Frame {Math.min(frame, (source.total ?? 1) - 1)} ·{" "}
                    {source.fps} fps
                  </span>
                  <span className="ml-auto">
                    Original blue annotations included
                  </span>
                </>
              )}
            </div>
          </div>
          {source.subscribe && (
            <div className={card + " p-4"}>
              <div className="mb-3 flex items-center gap-2 font-bold">
                <Focus size={16} className="text-blue" /> Frame inspector
              </div>
              {active ? (
                <div className="flex flex-wrap items-center gap-4">
                  <Crop row={active} />
                  {Object.entries({
                    "OCR text": active.raw || "Unreadable",
                    Plate: active.plate || "—",
                    Detector: score(active.detConf),
                    OCR: score(active.ocrConf),
                    Format: active.valid ? "Matches" : "Review",
                  }).map(([label, value]) => (
                    <div key={label}>
                      <div className="mb-1 text-[11px] text-text-muted">
                        {label}
                      </div>
                      <strong className="font-mono">{value}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-text-muted">
                  No saved detection at this frame. Select a reading to inspect
                  its source.
                </p>
              )}
            </div>
          )}
        </div>
        <aside
          className={
            card +
            " flex h-[max(510px,calc(100dvh-172px))] min-w-0 flex-col overflow-hidden"
          }
        >
          <header className="flex items-center gap-2 px-4 pt-4">
            <ScanLine size={18} className="text-blue" />
            <h2 className="text-sm font-bold">Plate readings</h2>
            {source.subscribe && (
              <button
                disabled={!shown.length}
                title="Export filtered readings"
                onClick={() => download(shown.map((r) => r.best))}
                className="ml-auto flex cursor-pointer items-center gap-1.5 font-semibold text-blue disabled:opacity-50"
              >
                <Download size={14} /> CSV
              </button>
            )}
          </header>
          {!source.subscribe ? (
            <div className="m-auto max-w-72 p-6 text-center leading-6 text-text-muted">
              <Film className="mx-auto mb-3 text-blue" />
              <strong className="text-navy">Preview only</strong>
              <p>This file stays in your browser until you start analysis.</p>
            </div>
          ) : (
            <>
              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between text-text-muted">
                  <span>
                    {seen.length} of {rows.length} detections
                  </span>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={all}
                      onChange={(e) => setAll(e.target.checked)}
                      className="accent-blue"
                    />{" "}
                    Full clip
                  </label>
                </div>
                <label className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 focus-within:border-blue">
                  <Search size={15} className="text-text-muted" />
                  <input
                    type="search"
                    placeholder="Search plate or raw OCR"
                    aria-label="Search readings"
                    className="w-full outline-none"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
              </div>
              <div className="flex border-b border-border px-2">
                {Object.entries({
                  Grouped: grouped.length,
                  Review: review.length,
                  Raw: seen.length,
                }).map(([name, count]) => (
                  <button
                    key={name}
                    aria-pressed={mode === name}
                    onClick={() => setMode(name)}
                    className="flex-1 cursor-pointer border-b-2 border-transparent pb-3 font-semibold text-text-muted aria-pressed:border-blue aria-pressed:text-blue"
                  >
                    {name} {count}
                  </button>
                ))}
              </div>
              <div className="bg-surface px-4 py-2 text-[11px] text-text-muted">
                {mode === "Grouped"
                  ? "Best OCR score per distinct plate text"
                  : mode === "Review"
                    ? "Readings outside the expected plate format"
                    : "All detections, including repeated readings"}
              </div>
              <div ref={list} className="min-h-0 flex-1 overflow-y-auto">
                {shown.slice(0, limit).map(({ best: d, count }) => (
                  <button
                    key={d.id}
                    onClick={() => seek(d)}
                    aria-pressed={active === d}
                    className="flex w-full cursor-pointer items-center gap-3 border-b border-border px-4 py-3 text-left hover:bg-surface aria-pressed:bg-blue-light"
                  >
                    <Crop row={d} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-[13px] font-bold">
                        {d.plate || "Unreadable"}
                      </span>
                      <span className="mt-1 flex items-center gap-1 text-[11px] text-text-muted">
                        {!d.valid && (
                          <TriangleAlert
                            size={13}
                            aria-label="Check format"
                            className="text-amber"
                          />
                        )}{" "}
                        OCR {score(d.ocrConf)} {count > 1 && " · ×" + count}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-blue">
                      {stamp(d.time)}
                    </span>
                  </button>
                ))}
                {!shown.length && (
                  <p className="p-6 text-center text-text-muted">
                    {query
                      ? "No matching readings."
                      : "No readings in this view. Play the video or select Full clip."}
                  </p>
                )}
                {shown.length > limit && (
                  <button
                    className="w-full cursor-pointer p-3 font-semibold text-blue"
                    onClick={() => setLimit(limit + 60)}
                  >
                    Show more
                  </button>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
