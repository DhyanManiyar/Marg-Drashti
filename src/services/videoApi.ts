import type { VideoSource } from "./videoAnalysis"

export const api = "/api/anpr"

export type Job = {
  id: string
  name: string
  width: number
  height: number
  fps: number
  frames: number
  camera?: string
  start?: string
  model: string
  total: number
  status: string
  error?: string
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(api + path, init)
  if (!res.ok) {
    const detail = await res.json().catch(() => null)
    throw new Error(
      typeof detail?.detail === "string"
        ? detail.detail
        : "ANPR service unavailable or invalid request",
    )
  }
  return res.json()
}

export function jobSource(job: Job): VideoSource {
  const path = "/jobs/" + job.id
  return {
    ...job,
    url: api + path + "/video",
    subscribe(publish, fail) {
      const abort = new AbortController()
      let timer: number,
        cursor = 0
      async function poll() {
        try {
          const page = await request<{
            items: import("./videoAnalysis").Detection[]
            cursor: number
            complete: boolean
          }>(path + "/detections?after=" + cursor, { signal: abort.signal })
          if (abort.signal.aborted) return
          fail("")
          if (page.items.length) publish(page.items)
          cursor = page.cursor
          if (!page.complete)
            timer = window.setTimeout(
              poll,
              page.items.length === 200 ? 0 : 1200,
            )
        } catch (e) {
          if (!abort.signal.aborted) {
            fail("Detection stream interrupted. Retrying…")
            timer = window.setTimeout(poll, 2500)
          }
        }
      }
      poll()
      return () => {
        abort.abort()
        clearTimeout(timer)
      }
    },
  }
}
