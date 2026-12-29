import type { ReactNode } from "react"
import { MemoryStickIcon } from "lucide-react"

import { SummaryCard } from "@/components/summary-card"
import { cn } from "@/lib/utils"
import { SIZING_DAYS, type MemoryCheck, type MemoryUse } from "@/mocks/sizing"
import { CheckIcon, CheckList } from "@/pages/platform/health/check-list"

const gb = (value: number) =>
  `${(Math.round(value * 10) / 10).toLocaleString()} GB`

// Where the instance's memory goes, as one thin bar split into parts, with
// a tick for what SQL Server needs. The legend below carries the numbers.
function MemoryBar({ memory }: { memory: MemoryUse }) {
  const sqlParts = [
    { name: "Buffer pool", value: memory.bufferPoolGb, color: "bg-chart-1/40" },
    { name: "Plan cache", value: memory.planCacheGb, color: "bg-chart-3/40" },
    { name: "Query memory", value: memory.grantsGb, color: "bg-chart-2/40" },
    { name: "Other SQL Server", value: memory.otherGb, color: "bg-chart-4/40" },
  ]
  const used = sqlParts.reduce((sum, { value }) => sum + value, 0)
  const parts = [
    ...sqlParts,
    {
      name: "Windows and free",
      value: Math.max(0, memory.physicalGb - used),
      color: "bg-neutral/40",
    },
  ]
  // Wide enough for the instance or what it needs, whichever is more.
  const scale = Math.max(memory.physicalGb, memory.neededPhysicalGb)
  const share = (value: number) => `${(value / scale) * 100}%`
  const needs = memory.neededPhysicalGb

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sr-only">
        {`Memory: ${parts.map(({ name, value }) => `${name} ${gb(value)}`).join(", ")}. Needs a ${needs} GB instance.`}
      </figcaption>
      <div aria-hidden className="relative pt-4">
        {/* The track shows the room up to what's needed, when it's more. */}
        <div className="flex h-2 gap-0.5 rounded-full bg-muted">
          {parts.map(({ name, value, color }) =>
            value > 0 ? (
              <span
                key={name}
                className={cn("h-full rounded-full", color)}
                style={{ width: share(value) }}
              />
            ) : null
          )}
        </div>
        <span
          className="absolute top-0 bottom-[-4px] w-px bg-foreground"
          style={{ left: share(needs) }}
        />
        <span
          className={cn(
            "absolute top-0 text-[0.625rem] leading-none font-medium whitespace-nowrap",
            needs / scale > 0.6 ? "-translate-x-full pr-1" : "pl-1"
          )}
          style={{ left: share(needs) }}
        >
          Needs {needs} GB
        </span>
      </div>
      <ul aria-hidden className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
        {parts.map(({ name, value, color }) => (
          <li key={name} className="flex items-center gap-2">
            <span className={cn("size-2.5 shrink-0 rounded-sm", color)} />
            <span className="flex-1 truncate text-muted-foreground">
              {name}
            </span>
            <span className="tabular-nums">{gb(value)}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

// Checks that have a chart of their own on the Memory card.
const chartedChecks = ["Page life expectancy", "Lazy writes"]

// A check's pass or fail icon, for the title of the chart behind it.
export function ChartStatus({
  checks,
  name,
}: {
  checks: MemoryCheck[]
  name: string
}) {
  const check = checks.find(({ check }) => check === name)
  return check ? <CheckIcon passed={check.passed} /> : null
}

export function MemorySection({
  memory,
  checks,
  children,
}: {
  memory: MemoryUse
  checks: MemoryCheck[]
  // Charts of memory pressure over time, between the bar and the checks.
  children?: ReactNode
}) {
  const fits = memory.dataGb * 1.02 <= memory.bufferPoolGb + 0.1
  const inMemory = Math.min(
    100,
    Math.round((memory.bufferPoolGb / memory.dataGb) * 100)
  )
  // The charts above show these, with a pass or fail icon by their titles.
  const unchartedChecks = checks.filter(
    ({ check }) => !chartedChecks.includes(check)
  )
  return (
    <SummaryCard
      title="Memory"
      icon={MemoryStickIcon}
      action={
        <span className="text-xs text-muted-foreground">
          Last {SIZING_DAYS} days
        </span>
      }
    >
      <MemoryBar memory={memory} />
      <p className="text-xs text-muted-foreground">
        {gb(memory.dataGb)} of data, {fits ? "all of it" : `${inMemory}% of it`}{" "}
        in memory.
      </p>
      {children}
      <CheckList checks={unchartedChecks} />
    </SummaryCard>
  )
}
