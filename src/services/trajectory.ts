import {
  CAMERAS,
  VEHICLES,
  type Vehicle,
  type TrajectoryHop,
} from "../data/mock"

export type Sighting = TrajectoryHop & { date: string }
export type Journey = Omit<Vehicle, "trajectory"> & { trajectory: Sighting[] }
export const defaults = {
  plate: "",
  mode: "Partial",
  from: "",
  to: "",
  start: "",
  end: "",
  areas: [] as string[],
  cameras: [] as string[],
  type: "",
  color: "",
  make: "",
  direction: "",
  status: "",
  score: "",
  minSpeed: "",
  maxSpeed: "",
  minimum: "",
}
export type Filters = typeof defaults
export const names: Record<keyof Filters, string> = {
  plate: "Plate",
  mode: "Match",
  from: "From",
  to: "Through",
  start: "Start",
  end: "End",
  areas: "Area",
  cameras: "Camera",
  type: "Type",
  color: "Colour",
  make: "Make",
  direction: "Direction",
  status: "Blacklist",
  score: "Min plate score (%)",
  minSpeed: "Min km/h",
  maxSpeed: "Max km/h",
  minimum: "Min sightings",
}
export function demoDate(daysAgo = 0) {
  return new Date(Date.now() + 19800000 - daysAgo * 86400000)
    .toISOString()
    .slice(0, 10)
}
// The legacy fixtures only contain clock times. Keep their synthetic dates out of the query engine.
export function sampleJourneys(): Journey[] {
  return VEHICLES.map((v, i) => ({
    ...v,
    trajectory: v.trajectory.map((h) => ({ ...h, date: demoDate(i % 3) })),
  }))
}
export const areaOf = (location: string) => location.split(",")[0].trim()
const cameras = new Map(CAMERAS.map((c) => [c.id, c]))
export const normalize = (s: string) => s.toUpperCase().replace(/[\s-]/g, "")
export function plateMatches(plate: string, f: Filters) {
  const q = normalize(f.plate)
  const p = normalize(plate)
  if (!q) return true
  if (f.mode === "Exact") return p === q
  if (f.mode === "Similar")
    return (
      q.length === p.length && [...q].filter((c, i) => p[i] !== c).length <= 1
    )
  if (!/[?*]/.test(q)) return p.includes(q)
  if (!/^[A-Z0-9?*]+$/.test(q)) return false
  return new RegExp(
    "^" + q.split("?").join(".").split("*").join(".*") + "$",
  ).test(p)
}
export function validate(f: Filters) {
  if (f.from && f.to && f.from > f.to)
    return "End date must be on or after the start date."
  if (f.start && f.end && f.start > f.end)
    return "End time must follow start time within the daily window."
  if (f.minSpeed && f.maxSpeed && +f.minSpeed > +f.maxSpeed)
    return "Maximum speed must be at least the minimum."
  return ""
}
export function findJourneys(data: Journey[], f: Filters) {
  return data
    .flatMap((vehicle) => {
      if (
        !plateMatches(vehicle.plate, f) ||
        (f.type && vehicle.type !== f.type) ||
        (f.make && vehicle.make !== f.make) ||
        (f.color && vehicle.color !== f.color) ||
        (f.status && vehicle.blacklisted !== (f.status === "Flagged"))
      )
        return []
      const matches = vehicle.trajectory.filter((h) => {
        const cam = cameras.get(h.cameraId)
        return (
          (!f.from || h.date >= f.from) &&
          (!f.to || h.date <= f.to) &&
          (!f.start || h.timestamp >= f.start) &&
          (!f.end ||
            h.timestamp <= (f.end.length === 5 ? f.end + ":59" : f.end)) &&
          (!f.areas.length ||
            (cam && f.areas.includes(areaOf(cam.location)))) &&
          (!f.cameras.length || f.cameras.includes(h.cameraId)) &&
          (!f.direction || h.direction === f.direction) &&
          (!f.score || h.plateScore >= Number(f.score) / 100) &&
          (!f.minSpeed || (h.speed != null && h.speed >= +f.minSpeed)) &&
          (!f.maxSpeed || (h.speed != null && h.speed <= +f.maxSpeed))
        )
      })
      return matches.length >= Math.max(1, +f.minimum)
        ? [{ vehicle, matches }]
        : []
    })
    .sort(
      (a, b) =>
        Number(normalize(b.vehicle.plate) === normalize(f.plate)) -
        Number(normalize(a.vehicle.plate) === normalize(f.plate)),
    )
}
