import {
  ArchiveIcon,
  HardDriveIcon,
  LifeBuoyIcon,
  ListChecksIcon,
  ShieldCheckIcon,
  ShieldIcon,
  type LucideIcon,
} from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { toast } from "sonner"

import { EmptyState } from "@/components/empty-state"
import { GridCard } from "@/components/grid/grid-card"
import {
  useGrid,
  type ChosenFilters,
  type GridFilter,
} from "@/components/grid/use-grid"
import { StatTile } from "@/components/stat-tile"
import { Button } from "@/components/ui/button"
import { plural } from "@/lib/format"
import { serverPath } from "@/lib/navigation"
import { serverHealth, type HealthArea, type HealthState } from "@/mocks/health"
import { currentUser } from "@/mocks/people"
import type { Platform } from "@/mocks/platforms"
import { areaNames, unsnooze, useSnoozes } from "@/mocks/snoozes"
import { healthColumns } from "@/pages/platform/health/columns"
import {
  isSetAside,
  toRows,
  type HealthRow,
} from "@/pages/platform/health/issues"
import {
  SnoozeDialog,
  type SnoozeTarget,
} from "@/pages/platform/health/snooze-dialog"
import {
  healthLabel,
  healthText,
  healthTones,
} from "@/pages/platform/health/status"

const phoneColumns = ["name", "status", "disk"]
// Status only repeats the worst of the other columns, so it shows on phones
// alone, where those don't fit. The rows still sort by it, as do
// environment and criticality.
const hiddenColumns = [
  "status",
  "version",
  "application",
  "owner",
  "criticality",
]

const problemLabel = (state: HealthState) => healthLabel(state)

const filters: GridFilter<HealthRow>[] = [
  {
    key: "online",
    title: "Online",
    value: ({ reachable }) => (reachable ? "Yes" : "No"),
  },
  {
    key: "environment",
    title: "Environment",
    value: ({ environment }) => environment,
  },
  {
    key: "disk",
    // Set by its tile; the Filter menu keeps to the rest.
    inMenu: false,
    title: "Disk",
    value: ({ storage }) => problemLabel(storage),
  },
  {
    key: "ha",
    // Set by its tile; the Filter menu keeps to the rest.
    inMenu: false,
    title: "HA/DR",
    value: ({ ha }) => (ha.kind === "None" ? "None" : problemLabel(ha.state)),
  },
  {
    key: "jobs",
    // Set by its tile; the Filter menu keeps to the rest.
    inMenu: false,
    title: "Jobs",
    value: ({ jobs }) => [
      ...(jobs.failed > 0 ? ["Failed"] : []),
      ...(jobs.overdue > 0 ? ["Overdue"] : []),
      ...(jobs.failed + jobs.overdue === 0 ? ["All fine"] : []),
    ],
  },
  {
    key: "backups",
    // Set by its tile; the Filter menu keeps to the rest.
    inMenu: false,
    title: "Backups",
    value: ({ backups }) => problemLabel(backups.state),
  },
  {
    key: "security",
    // Set by its tile; the Filter menu keeps to the rest.
    inMenu: false,
    title: "Security",
    value: ({ security }) => problemLabel(security),
  },
  {
    key: "check",
    title: "Check",
    // Only the checks it failed.
    value: ({ checks }) =>
      checks.filter(({ passed }) => !passed).map(({ check }) => check),
  },
  { key: "version", title: "Version", value: ({ version }) => version },
]
const filterKeys = filters.map(({ key }) => key)

// What each tile filters the table to: the problems that count.
const tileFilters = {
  disk: ["Critical", "Warning"],
  ha: ["Critical", "Warning"],
  jobs: ["Failed", "Overdue"],
  backups: ["Critical", "Warning"],
  // Security warnings aren't on the list.
  security: ["Critical"],
}
type Tile = keyof typeof tileFilters

const tiles: {
  key: Tile
  area: HealthArea
  title: string
  icon: LucideIcon
  labels?: [string, string]
}[] = [
  { key: "disk", area: "disk", title: "Storage", icon: HardDriveIcon },
  { key: "ha", area: "ha", title: "HA/DR", icon: LifeBuoyIcon },
  {
    key: "jobs",
    area: "jobs",
    title: "Jobs",
    icon: ListChecksIcon,
    labels: ["failed", "overdue"],
  },
  { key: "backups", area: "backups", title: "Backups", icon: ArchiveIcon },
  {
    key: "security",
    area: "security",
    title: "Security",
    icon: ShieldIcon,
  },
]

// How many servers have a problem in one area, by severity, with the
// counts as the headline: "4 critical  6 warning", or "All clear". Snoozed
// problems and servers under maintenance don't count.
function AreaSummary({
  title,
  icon,
  states,
  labels = ["critical", "warning"],
  warningsCount,
  pressed,
  onClick,
}: {
  title: string
  icon: LucideIcon
  states: HealthState[]
  labels?: [string, string]
  // Whether warnings are problems to act on, as for all but security.
  warningsCount: boolean
  pressed: boolean
  onClick: () => void
}) {
  const critical = states.filter((state) => state === "Critical").length
  const warning = warningsCount
    ? states.filter((state) => state === "Warning").length
    : 0
  // Only the counts above zero.
  const counts = (
    [
      ["Critical", critical, labels[0]],
      ["Warning", warning, labels[1]],
    ] as const
  ).filter(([, count]) => count > 0)
  const worst = critical > 0 ? "Critical" : warning > 0 ? "Warning" : "OK"
  return (
    <StatTile
      label={title}
      icon={icon}
      pressed={pressed}
      onClick={onClick}
      tone={healthTones[worst]}
      value={
        <span className="flex flex-wrap gap-x-3.5 gap-y-1 text-xl">
          {counts.length === 0 ? (
            <span className="text-success-foreground">All clear</span>
          ) : (
            counts.map(([state, count, label]) => (
              <span key={state} className={healthText[state]}>
                <span className="font-semibold">{count}</span>{" "}
                <span className="text-sm">{label}</span>
              </span>
            ))
          )}
        </span>
      }
    />
  )
}

// Whether the table shows only one area's problems, as its tile does.
const isPicked = (chosen: ChosenFilters, tile: Tile) =>
  Object.entries(chosen).every(([key, values]) =>
    key === tile
      ? [...values].sort().join() === [...tileFilters[tile]].sort().join()
      : values.length === 0
  ) && (chosen[tile]?.length ?? 0) > 0

// One tile per area. A tile filters the table to its problems; again, it
// clears the filter.
function HealthTiles({
  rows,
  chosen,
  onPick,
}: {
  rows: HealthRow[]
  chosen: ChosenFilters
  onPick: (tile: Tile) => void
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {tiles.map(({ key, area, title, icon, labels }) => (
        <AreaSummary
          key={key}
          title={title}
          icon={icon}
          labels={labels}
          states={rows.map((row) => row.open[area])}
          warningsCount={area !== "security"}
          pressed={isPicked(chosen, key)}
          onClick={() => onPick(key)}
        />
      ))}
    </div>
  )
}

// The servers with a problem to act on, worst first: offline, then by
// the worst problem, Production before UAT and Development, then by
// criticality. Healthy servers are in Inventory; snoozed problems and
// servers under maintenance are set aside. A row opens the server's page.
export function ServerHealth({ platform }: { platform: Platform }) {
  const servers = serverHealth(platform)
  const snoozes = useSnoozes()
  const rows = useMemo(() => toRows(servers, snoozes), [servers, snoozes])
  const listed = useMemo(
    () => rows.filter(({ action }) => action !== "OK"),
    [rows]
  )
  const setAside = useMemo(() => rows.filter(isSetAside), [rows])
  const [showSetAside, setShowSetAside] = useState(false)
  const [snoozing, setSnoozing] = useState<SnoozeTarget | null>(null)
  const navigate = useNavigate()
  const table = useRef<HTMLElement>(null)

  // The filters live in the address, as ?disk=Critical&disk=Warning, so a
  // filtered view can be shared.
  const [params, setParams] = useSearchParams()
  const chosen = useMemo(
    () =>
      Object.fromEntries(
        filterKeys
          .map((key) => [key, params.getAll(key)] as const)
          .filter(([, values]) => values.length > 0)
      ),
    [params]
  )
  const setChosen = (next: ChosenFilters) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current)
        for (const key of filterKeys) {
          updated.delete(key)
          for (const value of next[key] ?? []) updated.append(key, value)
        }
        return updated
      },
      { replace: true }
    )
  const pick = (tile: Tile) => {
    setChosen(isPicked(chosen, tile) ? {} : { [tile]: tileFilters[tile] })
    table.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const columns = useMemo(
    () =>
      healthColumns(platform, {
        onSnooze: ({ name }, area) => setSnoozing({ server: name, area }),
        onUnsnooze: ({ name }, area) => {
          unsnooze(platform, name, area, currentUser.id)
          toast.success(`Ended the ${areaNames[area]} snooze on ${name}`)
        },
        serverPath: (name) => serverPath(platform, name),
      }),
    [platform]
  )
  const grid = useGrid({
    data: showSetAside ? [...listed, ...setAside] : listed,
    columns,
    getRowId: ({ name }) => name,
    filters,
    phoneColumns,
    hiddenColumns,
    sorting: [
      { id: "reachable", desc: true },
      { id: "status", desc: true },
      { id: "environment", desc: false },
      { id: "criticality", desc: false },
    ],
    pinStart: ["name"],
    pinEnd: ["actions"],
    chosen,
    onChosenChange: setChosen,
  })

  const maintenance = setAside.filter(({ maintenance }) => maintenance?.active)
  const snoozed = setAside.length - maintenance.length
  const asideNote = [
    maintenance.length > 0 && `${maintenance.length} under maintenance`,
    snoozed > 0 && `${snoozed} snoozed`,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <>
      <HealthTiles rows={rows} chosen={chosen} onPick={pick} />
      <section
        ref={table}
        className="flex scroll-mt-4 flex-col gap-3"
        aria-labelledby="server-health"
      >
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h2 id="server-health" className="text-base font-semibold">
            Action Required
          </h2>
          <span className="text-base text-muted-foreground">
            {plural(listed.length, "server")} of {servers.length}
          </span>
          {setAside.length > 0 && (
            <span className="text-xs text-muted-foreground">
              · Set aside: {asideNote}
              <Button
                variant="link"
                size="xs"
                className="h-auto px-1 text-xs"
                aria-pressed={showSetAside}
                onClick={() => setShowSetAside((shown) => !shown)}
              >
                {showSetAside ? "Hide them" : "Show them"}
              </Button>
            </span>
          )}
        </div>
        {listed.length === 0 && !showSetAside ? (
          <EmptyState
            icon={ShieldCheckIcon}
            tone="success"
            title={`All ${servers.length} servers are healthy`}
          />
        ) : (
          <GridCard
            {...grid.cardProps}
            noun="servers"
            autoWidth
            onRowClick={({ name }) => navigate(serverPath(platform, name))}
          />
        )}
      </section>
      <SnoozeDialog
        platform={platform}
        target={snoozing}
        onClose={() => setSnoozing(null)}
      />
    </>
  )
}
