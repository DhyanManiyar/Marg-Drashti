import { useState, type ComponentProps } from "react"
import { Image, Video, Upload, RotateCcw } from "lucide-react"
import Scanner from "./Scanner"
import VideoAnalysis from "./VideoAnalysis"

export default function ScannerWorkspace(
  props: ComponentProps<typeof Scanner>,
) {
  const [image, setImage] = useState(false)
  const [file, setFile] = useState<File>()
  return (
    <section className="flex min-w-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-border bg-white px-5 py-3 text-xs font-semibold">
        {([
          [Video, "Video analysis"],
          [Image, "Image scanner"],
        ] as const).map(([Icon, label], index) => (
          <button
            key={index}
            aria-pressed={image === !!index}
            onClick={() => setImage(!!index)}
            className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-text-muted hover:bg-surface aria-pressed:bg-blue-light aria-pressed:text-blue"
          >
            <Icon size={16} />
            {String(label)}
          </button>
        ))}
        {!image && (
          <div className="ml-auto flex items-center gap-3">
            {file && (
              <button
                className="flex items-center gap-2 cursor-pointer text-blue"
                onClick={() => setFile(undefined)}
              >
                <RotateCcw size={14} /> Open replay
              </button>
            )}
            <label className="relative flex cursor-pointer items-center gap-2 rounded-lg bg-blue px-4 py-2.5 text-white focus-within:ring-2 ring-offset-2">
              <Upload size={15} /> Upload video
              <input
                aria-label="Upload video"
                className="absolute inset-0 w-full cursor-pointer opacity-0"
                type="file"
                accept="video/*"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) setFile(f)
                  e.target.value = ""
                }}
              />
            </label>
          </div>
        )}
      </div>
      {image ? <Scanner {...props} /> : <VideoAnalysis file={file} />}
    </section>
  )
}
