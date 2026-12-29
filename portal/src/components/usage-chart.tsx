import {
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react"
import { format } from "date-fns"

export type ChartPoint = { date: Date; value: number }

// One measure over time as a thin line, with a hairline for its limit. Hover
// or the arrow keys show each day's value.
export function UsageChart({
  label,
  points,
  max,
  formatValue,
  limit,
  status,
}: {
  // What's plotted, such as "CPU, busiest 5% each day".
  label: string
  // An icon before the label, such as whether the check it backs passed.
  status?: ReactNode
  points: ChartPoint[]
  // The top of the scale, such as 100 for a percentage.
  max: number
  formatValue: (value: number) => string
  limit?: { value: number; label: string }
}) {
  const [active, setActive] = useState<number>()
  const last = points.length - 1
  const x = (index: number) => (index / last) * 100
  const y = (value: number) => 100 - (Math.min(value, max) / max) * 100
  const line = points
    .map(({ value }, index) => `${index ? "L" : "M"}${x(index)},${y(value)}`)
    .join(" ")
  const shown = active ?? last
  const point = points[shown]

  function pointAt(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const share = (event.clientX - box.left) / box.width
    setActive(Math.max(0, Math.min(last, Math.round(share * last))))
  }

  function step(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      Home: -last,
      End: last,
    }
    if (!(event.key in moves)) return
    event.preventDefault()
    setActive(Math.max(0, Math.min(last, shown + moves[event.key])))
  }

  // A line needs two days.
  if (points.length < 2)
    return (
      <figure className="flex flex-col gap-1.5 text-xs">
        <figcaption className="font-medium">{label}</figcaption>
        <p className="rounded-md bg-muted px-3 py-6 text-center text-muted-foreground">
          Not enough history yet.
        </p>
      </figure>
    )

  return (
    <figure className="flex flex-col gap-1.5">
      <figcaption className="flex items-baseline justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-medium">
          {status}
          {label}
        </span>
        {/* The value under the pointer, or the latest day's. */}
        <span className="text-muted-foreground tabular-nums">
          {format(point.date, "MMM d")}:{" "}
          <span className="font-medium text-foreground">
            {formatValue(point.value)}
          </span>
        </span>
      </figcaption>
      <div className="grid grid-cols-[auto_1fr] gap-x-2">
        <div className="flex h-20 flex-col justify-between text-[0.625rem] text-muted-foreground tabular-nums">
          <span className="-mt-1.5">{formatValue(max)}</span>
          <span className="-mb-1.5">{formatValue(0)}</span>
        </div>
        <div
          role="img"
          tabIndex={0}
          aria-label={`${label}. Latest ${formatValue(points[last].value)}. Use the arrow keys to read each day.`}
          className="relative h-20 touch-none rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onPointerMove={pointAt}
          onPointerDown={pointAt}
          onPointerLeave={() => setActive(undefined)}
          onKeyDown={step}
          onBlur={() => setActive(undefined)}
        >
          <svg
            aria-hidden
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
          >
            <line
              x1="0"
              x2="100"
              y1="100"
              y2="100"
              className="stroke-border"
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1="0"
              x2="100"
              y1="0"
              y2="0"
              className="stroke-border"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={`${line} L100,100 L0,100 Z`}
              className="fill-chart-1 opacity-10"
            />
            {limit && (
              <line
                x1="0"
                x2="100"
                y1={y(limit.value)}
                y2={y(limit.value)}
                className="stroke-muted-foreground"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            )}
            <path
              d={line}
              fill="none"
              className="stroke-chart-1"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {limit && (
            <span
              className="absolute right-3 -translate-y-1/2 rounded-sm bg-card px-1 text-[0.625rem] leading-tight text-muted-foreground"
              style={{ top: `${y(limit.value)}%` }}
            >
              {limit.label}
            </span>
          )}
          {active !== undefined && (
            <span
              aria-hidden
              className="absolute inset-y-0 w-px bg-foreground/40"
              style={{ left: `${x(active)}%` }}
            />
          )}
          <span
            aria-hidden
            className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-chart-1 ring-2 ring-card"
            style={{ left: `${x(shown)}%`, top: `${y(point.value)}%` }}
          />
        </div>
        <div />
        <div className="mt-1 flex justify-between text-[0.625rem] text-muted-foreground">
          <span>{format(points[0].date, "MMM d")}</span>
          <span>{format(points[last].date, "MMM d")}</span>
        </div>
      </div>
    </figure>
  )
}
