import { useEffect, useState } from "react"
import { request } from "../services/videoApi"

export type Location = {
  id: string
  name: string
  area: string
  lat: number
  lng: number
  correction: number
}

const field = "min-w-0 rounded-md border border-border p-2 text-xs"

export default function CameraSetup() {
  const [cameras, set] = useState<Location[]>([])
  const [selected, select] = useState("")
  const [error, fail] = useState("")
  const [adding, show] = useState(false)
  useEffect(() => {
    request<Location[]>("/cameras")
      .then(set)
      .catch((e) => fail(String(e)))
  }, [])
  async function register(form: HTMLFormElement) {
    const body = new FormData(form)
    const values = Object.fromEntries(
      ["name", "area", "lat", "lng", "correction"].map((k) => [k, body.get(k)]),
    )
    try {
      const camera = await request<Location>("/cameras", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, verified: true }),
      })
      set((prev) => [...prev, camera])
      select(camera.id)
      show(false)
      fail("")
    } catch (e) {
      fail(String(e))
    }
  }
  return (
    <>
      <label>
        Camera{" "}
        <select
          className={field}
          name="camera"
          value={selected}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">Unknown</option>
          {cameras.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.area}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="font-semibold text-blue"
        onClick={() => show(!adding)}
      >
        {adding ? "Close" : "+ Register camera"}
      </button>
      <label>
        Recording start (IST){" "}
        <input className={field} type="datetime-local" step="1" name="start" />
      </label>
      <span className="text-text-muted">
        Both fields required for trajectory review.
      </span>
      {adding && (
        <fieldset className="flex w-full flex-wrap items-center gap-2 rounded-lg bg-surface p-3">
          {["name", "area", "lat", "lng", "correction"].map((k, i) => (
            <label key={k}>
              {
                [
                  "Camera name",
                  "Area",
                  "Latitude",
                  "Longitude",
                  "Clock adjustment (s)",
                ][i]
              }{" "}
              <input
                className={field + " w-28"}
                required
                type={i > 1 ? "number" : "text"}
                step="any"
                name={k}
                defaultValue={i === 4 ? 0 : undefined}
              />
            </label>
          ))}
          <label>
            <input type="checkbox" required name="verified" /> Coordinates
            verified
          </label>
          <button
            type="button"
            className="font-bold text-blue"
            onClick={(e) => {
              const form = e.currentTarget.form!
              if (form.reportValidity()) register(form)
            }}
          >
            Save camera
          </button>
        </fieldset>
      )}
      {error && <span role="alert">{error}</span>}
    </>
  )
}
