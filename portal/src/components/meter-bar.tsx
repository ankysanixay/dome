import { toneSoft, type Tone } from "@/lib/tones"
import { cn } from "@/lib/utils"

// A thin bar showing a share, such as cores in use against those owned.
export function MeterBar({
  value,
  max,
  tone = "indigo",
  label,
  className,
}: {
  value: number
  max: number
  tone?: Tone
  // Leave out when the value is written next to the bar.
  label?: string
  // Width or height, such as w-10 or h-2.
  className?: string
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div
      {...(label
        ? {
            role: "meter",
            "aria-label": label,
            "aria-valuenow": value,
            "aria-valuemin": 0,
            "aria-valuemax": max,
          }
        : { "aria-hidden": true })}
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full bg-muted",
        className
      )}
    >
      <div
        className={cn("h-full rounded-full", toneSoft[tone])}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}
