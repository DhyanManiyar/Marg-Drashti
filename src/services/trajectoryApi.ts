import { request } from "./videoApi"
import type { Filters } from "./trajectory"

export interface RegisteredCamera {
  id: string
  name: string
  area: string
  lat: number
  lng: number
}
export interface Visit extends Omit<RegisteredCamera, "id"> {
  id: string
  camera: string
  job: string
  plate: string
  firstUTC: string
  lastUTC: string
  time: number
  score: number | null
  frames: number
  cropUrl: string
  review: string
  active: number
}
export interface Trip {
  plate: string
  sightings: Visit[]
  matchedIds: string[]
}
export type Evidence = { job: string; time: number }
export const ist = (utc: string) =>
  new Date(Date.parse(utc) + 19800000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ")
export function search(f: Filters, page: number, signal: AbortSignal) {
  const query = Object.fromEntries(
    Object.entries(f).filter(([, v]) => v !== "" && v.length),
  )
  return request<{ items: Trip[]; more: boolean }>("/trajectories/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...query, page }),
    signal,
  })
}
