// Adapter boundary for saved detections and incremental detector/OCR updates.
// Times are video seconds, coordinates are xyxy in the source frame.

export interface Detection {
  id: string
  frame: number
  time: number
  endTime?: number | null
  bbox: number[]
  detConf: number
  raw: string | null
  plate: string | null
  ocrConf: number | null
  valid: boolean
  tile?: number
  cropUrl?: string
}

export interface VideoSource {
  total?: number
  initialTime?: number
  id?: string
  name: string
  url: string
  width: number
  height: number
  fps: number
  subscribe?: (
    publish: (batch: Detection[]) => void,
    fail: (message: string) => void,
  ) => () => void
}

export const replay: VideoSource = {
  name: "traffic.mp4",
  url: new URL("../data/traffic.mp4", import.meta.url).href,
  total: 606,
  width: 3840,
  height: 2160,
  fps: 30,
  subscribe(publish, fail) {
    let active = true
    import("../data/traffic.json")
      .then(({ default: rows }) => {
        if (active) publish(rows)
      })
      .catch(() => {
        if (active) fail("Could not load saved detections.")
      })
    return () => {
      active = false
    }
  },
}
// A later OCR result replaces the corresponding box using its stable id.

export function mergeRows(previous: Detection[], batch: Detection[]) {
  const byId = new Map(previous.map((d) => [d.id, d]))
  for (const d of batch) byId.set(d.id, d)
  return [...byId.values()].sort((a, b) => a.time - b.time)
}

export function groupRows(rows: Detection[]) {
  const groups = new Map<string, { best: Detection; count: number }>()
  for (const row of rows) {
    if (!row.plate) continue
    const group = groups.get(row.plate)
    if (!group) groups.set(row.plate, { best: row, count: 1 })
    else {
      group.count++
      if ((row.ocrConf ?? -1) > (group.best.ocrConf ?? -1)) group.best = row
    }
  }
  return [...groups.values()].reverse()
}
