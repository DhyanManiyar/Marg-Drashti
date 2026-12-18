import { useState, useEffect, useRef, type ComponentProps } from "react"
import { Image, Video, Upload, RotateCcw } from "lucide-react"
import { jobSource, request, type Job } from "../services/videoApi"
import type { VideoSource } from "../services/videoAnalysis"
import ReviewVisits from "./ReviewVisits"
import CameraSetup from "./CameraSetup"
import Scanner from "./Scanner"
import VideoAnalysis from "./VideoAnalysis"

type Models = {
  models: { id: string; confidence: number; missing: string[] }[]
  sahi: boolean
}

const field = "min-w-0 rounded-md border border-border bg-white p-2 text-xs"

const active = (job?: Job) => job && ["queued", "running"].includes(job.status)

export default function ScannerWorkspace(
  props: ComponentProps<typeof Scanner> & {
    evidence?: import("../services/trajectoryApi").Evidence
    onConsumed: () => void
    viewReal: (plate: string) => void
  },
) {
  const [image, setImage] = useState(false)
  const [file, setFile] = useState<File>()
  const [remote, open] = useState<VideoSource>()
  const [job, setJob] = useState<Job>()
  const [history, list] = useState<Job[]>([])
  const [models, configure] = useState<Models>()
  const [preset, choose] = useState("rt960")
  const [confidence, setConfidence] = useState(0.1)
  const [opening, pending] = useState(false)
  const [busy, upload] = useState(false)
  const [error, fail] = useState("")
  const version = useRef(0)
  const model = models?.models.find((m) => m.id === preset)
  function reset(f?: File) {
    version.current++
    pending(false)
    fail("")
    open(undefined)
    setJob(undefined)
    setFile(f)
  }
  async function refresh() {
    try {
      list(await request<Job[]>("/jobs"))
      configure(await request<Models>("/models"))
    } catch {
      configure(undefined)
    }
  }
  async function load(id: string, time?: number) {
    reset()
    pending(true)
    const token = version.current
    try {
      const j = await request<Job>("/jobs/" + id)
      if (token !== version.current) return
      setJob(j)
      open({ ...jobSource(j), initialTime: time })
    } catch (e) {
      if (token === version.current) fail(String(e))
    } finally {
      if (token === version.current) pending(false)
    }
  }
  useEffect(() => {
    refresh()
    if (props.evidence) {
      load(props.evidence.job, props.evidence.time)
      props.onConsumed()
    }
    return () => {
      version.current++
    }
  }, [])
  useEffect(() => {
    if (!job || !active(job)) return
    const id = job.id,
      token = version.current
    let stopped = false,
      timer: number
    async function status() {
      try {
        const next = await request<Job>("/jobs/" + id)
        if (stopped || token !== version.current) return
        fail("")
        setJob(next)
        if (!active(next)) {
          refresh()
          return
        }
      } catch {
        if (!stopped) fail("Connection lost. Retrying job status…")
      }
      if (!stopped) timer = window.setTimeout(status, 1200)
    }
    timer = window.setTimeout(status, 1000)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [job?.id, job?.status])
  async function start(form: HTMLFormElement) {
    if (!file || busy) return
    const body = new FormData(form)
    if (body.has("verified")) {
      upload(false)
      fail("Save or close camera registration first.")
      return
    }
    if (body.get("start"))
      body.set("start", String(body.get("start")) + "+05:30")
    body.set("video", file)
    body.set("enhancement", String(body.has("enhancement")))
    const token = version.current
    upload(true)
    fail("")
    try {
      const { id } = await request<{ id: string }>("/jobs", {
        method: "POST",
        body,
      })
      if (token === version.current) await load(id)
      refresh()
    } catch (e) {
      if (token === version.current) fail(String(e))
    } finally {
      upload(false)
    }
  }
  return (
    <section className="flex min-w-0 flex-1 flex-col overflow-auto text-xs [&_button]:cursor-pointer [&_button:disabled]:opacity-50">
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-white px-4 py-3 font-semibold">
        {([
          [Video, "Video analysis"],
          [Image, "Image scanner"],
        ] as const).map(([Icon, label], i) => (
          <button
            key={label}
            aria-pressed={image === !!i}
            onClick={() => setImage(!!i)}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-text-muted aria-pressed:bg-blue-light aria-pressed:text-blue"
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
        {!image && (
          <>
            <button className="ml-auto text-blue" onClick={() => load("saved")}>
              Saved scan
            </button>
            {(file || remote || error) && (
              <button
                className="flex items-center gap-1 text-blue"
                onClick={() => reset()}
              >
                <RotateCcw size={14} />
                Open replay
              </button>
            )}
            <select
              className={field + " max-w-44"}
              aria-label="Analysis history"
              value={job?.id === "saved" ? "" : (job?.id ?? "")}
              onFocus={refresh}
              onChange={(e) => load(e.target.value)}
            >
              <option disabled value="">
                Analysis history
              </option>
              {history.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name} · {j.model} · {j.status} · {j.id.slice(0, 6)}
                </option>
              ))}
            </select>
            <label className="relative flex items-center gap-2 rounded-lg bg-blue px-4 py-2.5 text-white">
              <Upload size={15} />
              Upload video
              <input
                aria-label="Upload video"
                className="absolute inset-0 w-full cursor-pointer opacity-0"
                type="file"
                accept="video/*"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) {
                    reset(f)
                    refresh()
                  }
                  e.target.value = ""
                }}
              />
            </label>
          </>
        )}
      </div>
      {image ? (
        <Scanner {...props} />
      ) : (
        <>
          {file && (
            <form
              className="flex flex-wrap items-center gap-3 border-b border-border bg-white px-4 py-2"
              onSubmit={(e) => {
                e.preventDefault()
                start(e.currentTarget)
              }}
            >
              <CameraSetup />
              <select
                className={field}
                name="model"
                aria-label="Detector"
                value={preset}
                onChange={(e) => {
                  choose(e.target.value)
                  setConfidence(
                    models!.models.find((m) => m.id === e.target.value)!
                      .confidence,
                  )
                }}
              >
                {models?.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id.toUpperCase()} · Awiros
                  </option>
                ))}
              </select>
              <label>
                Threshold{" "}
                <input
                  className={field + " w-20"}
                  name="confidence"
                  type="number"
                  min="0"
                  max="1"
                  step=".001"
                  required
                  value={confidence}
                  onChange={(e) => setConfidence(+e.target.value)}
                />
              </label>
              <label>
                <input type="checkbox" name="sahi" disabled={!models?.sahi} />{" "}
                SAHI
              </label>
              <label>
                <input type="checkbox" name="enhancement" defaultChecked />{" "}
                Enhance crops
              </label>
              <button
                disabled={busy || !model || !!model.missing.length}
                className="rounded-lg bg-blue px-4 py-2 font-bold text-white"
              >
                {busy ? "Uploading…" : "Start analysis"}
              </button>
              <span>
                {!model
                  ? "Backend unavailable"
                  : model.missing.length
                    ? "Missing: " + model.missing.join(", ")
                    : "H.264 MP4 · 512 MiB max"}
              </span>
            </form>
          )}
          {job && job.id !== "saved" && (
            <div className="flex flex-wrap items-center gap-3 bg-white px-4 py-2">
              <strong>
                {job.model} · {job.status}
              </strong>
              <progress
                value={job.total ? job.frames : undefined}
                max={job.total || 1}
              />
              {job.frames} / {job.total || "?"} frames processed
              {active(job) && (
                <button
                  className="text-red"
                  onClick={() =>
                    request("/jobs/" + job.id + "/cancel", {
                      method: "POST",
                    }).catch((e) => fail(String(e)))
                  }
                >
                  Cancel
                </button>
              )}
              {job.error}
            </div>
          )}
          {job?.status === "completed" && job.camera && job.start && (
            <ReviewVisits
              key={job.id}
              job={job.id}
              onView={props.viewReal}
              inspect={(time) => {
                setJob({ ...job })
                open({ ...jobSource(job), initialTime: time })
              }}
            />
          )}
          {error && (
            <p role="alert" className="p-2 text-red">
              {error}
            </p>
          )}
          {opening ? (
            <p className="p-4">Opening analysis…</p>
          ) : !error || remote || file ? (
            <VideoAnalysis
              key={
                file
                  ? version.current
                  : (remote?.url ?? "") + remote?.initialTime
              }
              file={file}
              remote={remote}
            />
          ) : null}
        </>
      )}
    </section>
  )
}
