import { useRef, useState } from "react"
import { SlidersHorizontal, X } from "lucide-react"
import { CAMERAS, VEHICLES } from "../data/mock"
import {
  areaOf,
  defaults,
  demoDate,
  names,
  validate,
  type Filters,
} from "../services/trajectory"

export const field =
  "min-w-0 rounded-lg border border-border bg-white px-3 py-2.5 font-medium text-navy focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue-light"

export const action =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-blue px-4 py-2.5 font-semibold text-white hover:brightness-95"

const unique = (xs: string[]) => [...new Set(xs)].sort()

const options = {
  type: unique(VEHICLES.map((v) => v.type)),
  color: unique(VEHICLES.map((v) => v.color)),
  make: unique(VEHICLES.map((v) => v.make)),
  direction: ["NB", "SB", "EB", "WB"],
  status: ["Flagged", "Unflagged"],
}

const locations = {
  areas: unique(CAMERAS.map((c) => areaOf(c.location))).map((a) => [a, a]),
  cameras: CAMERAS.map((c) => [c.id, c.id + " · " + c.name]),
}

export default function TrajectoryFilters({
  value,
  apply,
  count,
  registered,
}: {
  value: Filters
  apply: (v: Filters) => void
  count: number
  registered?: import("../services/trajectoryApi").RegisteredCamera[]
}) {
  const available = registered
    ? {
        areas: unique(registered.map((c) => c.area)).map((a) => [a, a]),
        cameras: registered.map((c) => [c.id, c.name + " · " + c.area]),
      }
    : locations
  const dialog = useRef<HTMLDialogElement>(null)
  const [f, set] = useState(value)
  const error = validate(f)
  function input(key: keyof Filters, type = "number") {
    return (
      <label key={key} className="grid min-w-0 gap-1.5">
        {names[key]}
        <input
          className={field}
          type={type}
          step={type === "time" ? 1 : undefined}
          disabled={!!registered && (key === "minSpeed" || key === "maxSpeed")}
          min={type === "number" ? (key === "minimum" ? 1 : 0) : undefined}
          max={key === "score" ? 100 : undefined}
          placeholder="Any"
          value={f[key]}
          onChange={(e) => set({ ...f, [key]: e.target.value })}
        />
      </label>
    )
  }
  return (
    <>
      <button
        type="button"
        className={
          field + " flex items-center justify-center gap-2 hover:bg-surface"
        }
        onClick={() => {
          set(value)
          dialog.current?.showModal()
        }}
      >
        <SlidersHorizontal size={15} /> Filters {count || ""}
      </button>
      <dialog
        ref={dialog}
        aria-label="Trajectory filters"
        className="m-auto max-h-[90dvh] w-[min(720px,94vw)] rounded-2xl text-xs font-semibold text-text-muted shadow-xl backdrop:bg-navy/40"
      >
        <form
          className="flex max-h-[90dvh] flex-col"
          onSubmit={(e) => {
            e.preventDefault()
            if (!error) {
              apply(f)
              dialog.current?.close()
            }
          }}
        >
          <header className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-base font-bold text-navy">
              Trajectory filters
            </h2>
            <button
              type="button"
              aria-label="Close filters"
              onClick={() => dialog.current?.close()}
            >
              <X size={19} />
            </button>
          </header>
          <div className="space-y-4 overflow-auto p-5">
            <div className="flex flex-wrap items-center gap-3">
              <strong className="mr-auto text-navy">
                Date & daily time window · IST
              </strong>
              {["Today", "Yesterday", "Last 3 days"].map((s, i) => (
                <button
                  type="button"
                  key={s}
                  className="text-blue"
                  onClick={() =>
                    set({
                      ...f,
                      from: demoDate(i),
                      to: demoDate(i === 1 ? 1 : 0),
                    })
                  }
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {input("from", "date")}
              {input("to", "date")}
              {input("start", "time")}
              {input("end", "time")}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["areas", "cameras"] as const).map((k) => (
                <fieldset key={k} className="min-w-0">
                  <legend className="mb-2 text-navy">
                    {names[k]} · {f[k].length || "Any"}
                  </legend>
                  <div className="h-32 overflow-auto rounded-lg border border-border p-2">
                    {available[k].map(([id, label]) => (
                      <label
                        key={id}
                        className="flex items-center gap-2 rounded p-1.5 font-medium hover:bg-surface"
                      >
                        <input
                          type="checkbox"
                          className="accent-blue"
                          checked={f[k].includes(id)}
                          onChange={(e) =>
                            set({
                              ...f,
                              [k]: e.target.checked
                                ? [...f[k], id]
                                : f[k].filter((v) => v !== id),
                            })
                          }
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
            <h3 className="text-navy">
              {registered
                ? "Only OCR score and sighting count are available for real scans."
                : "Vehicle & sighting details"}
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Object.entries(options).map(([key, values]) => (
                <label key={key} className="grid min-w-0 gap-1.5">
                  {names[(key as keyof Filters)]}
                  <select
                    className={field}
                    disabled={!!registered}
                    value={f[(key as keyof Filters)]}
                    onChange={(e) => set({ ...f, [key]: e.target.value })}
                  >
                    <option value="">Any</option>
                    {values.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              ))}
              {input("score")}
              {input("minSpeed")}
              {input("maxSpeed")}
              {input("minimum")}
            </div>
          </div>
          {error && (
            <p role="alert" className="px-5 pb-2 text-red">
              {error}
            </p>
          )}
          <footer className="flex items-center justify-between border-t border-border px-5 py-3">
            <button
              type="button"
              onClick={() => set({ ...defaults, plate: f.plate, mode: f.mode })}
            >
              Clear filters
            </button>
            <button className={action}>Apply filters</button>
          </footer>
        </form>
      </dialog>
    </>
  )
}
