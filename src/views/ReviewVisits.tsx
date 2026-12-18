import { useEffect, useState } from "react"
import { request } from "../services/videoApi"
import { ist, type Visit } from "../services/trajectoryApi"

export default function ReviewVisits({
  job,
  onView,
  inspect,
}: {
  job: string
  onView?: (plate: string) => void
  inspect: (time: number) => void
}) {
  const [rows, set] = useState<Visit[]>([])
  const [error, fail] = useState("")
  useEffect(() => {
    const controller = new AbortController()
    request<Visit[]>("/jobs/" + job + "/sightings", {
      signal: controller.signal,
    })
      .then(set)
      .catch((e) => {
        if (!controller.signal.aborted) fail(String(e))
      })
    return () => controller.abort()
  }, [job])
  async function review(row: Visit, decision: string) {
    try {
      await request("/sightings/" + row.id + "?decision=" + decision, {
        method: "PATCH",
      })
      set((old) =>
        old.map((v) => (v.id === row.id ? { ...v, review: decision } : v)),
      )
    } catch (e) {
      fail(String(e))
    }
  }
  return (
    <details className="max-h-64 overflow-auto border-b border-border bg-white px-4 py-2">
      <summary className="cursor-pointer font-bold">
        Review camera sightings · {rows.length}
      </summary>
      {error && <p role="alert">{error}</p>}
      {!rows.length && (
        <p>
          No eligible sightings. A camera, start time and format-valid readings
          are required.
        </p>
      )}
      {rows.map((v) => (
        <div
          key={v.id}
          className="flex flex-wrap items-center gap-3 border-t border-border py-2"
        >
          <img
            alt="Original crop"
            loading="lazy"
            src={v.cropUrl}
            className="max-h-12 w-20 object-contain"
          />
          <button
            className="text-left text-blue"
            onClick={() => inspect(v.time)}
          >
            <strong className="block">
              {v.plate} · {v.frames} frames
            </strong>
            {v.name} · {ist(v.firstUTC)} IST
          </button>
          <span>{v.review}</span>
          {v.active ? (
            <>
              <button
                className="text-green"
                onClick={() => review(v, "approved")}
              >
                Approve
              </button>
              <button
                className="text-red"
                onClick={() => review(v, "rejected")}
              >
                Reject
              </button>
              {v.review === "approved" && (
                <button className="text-blue" onClick={() => onView?.(v.plate)}>
                  View trajectory
                </button>
              )}
            </>
          ) : (
            <span>Superseded run</span>
          )}
        </div>
      ))}
    </details>
  )
}
