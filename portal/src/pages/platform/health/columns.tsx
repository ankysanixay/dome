import type { ColumnDef } from "@tanstack/react-table"
import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import {
  ArrowDownRightIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  BellOffIcon,
  WrenchIcon,
} from "lucide-react"

import { CellLink, EnvBadge } from "@/components/grid/cells"
import { gridColumn, statusColumn } from "@/components/grid/column"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { DataGridFeatures } from "@/components/reui/data-grid/data-grid"
import { age, formatTime } from "@/lib/dates"
import { instancePath, serverPath } from "@/lib/navigation"
import { plural } from "@/lib/format"
import { cn } from "@/lib/utils"
import {
  backupLimits,
  diskSummary,
  drivesDetail,
  healthRank,
  type BackupHealth,
  type DiskTrend,
  type HealthState,
  type Maintenance,
} from "@/mocks/health"
import { personName } from "@/mocks/people"
import type { Platform } from "@/mocks/platforms"
import { lastDay, type Snooze } from "@/mocks/snoozes"
import type { HealthRow } from "@/pages/platform/health/issues"
import { RowMenu, type SnoozeActions } from "@/pages/platform/health/row-menu"
import { HealthIcon } from "@/pages/platform/health/health-icon"
import { healthColors, healthLabel } from "@/pages/platform/health/status"

type HealthColumn = ColumnDef<DataGridFeatures, HealthRow>

const column = gridColumn<HealthRow>

const trendIcons = {
  Up: ArrowUpRightIcon,
  Down: ArrowDownRightIcon,
  Stable: ArrowRightIcon,
}

// "Growing 1.2 GB a day", for the arrow's label.
function trendText(trend: DiskTrend, growth: number) {
  if (trend === "Stable") return "Holding steady over 30 days"
  return `${trend === "Up" ? "Growing" : "Shrinking"} ${Math.abs(growth)} GB a day over 30 days`
}

function trendArrow(trend: DiskTrend, growth: number) {
  const Icon = trendIcons[trend]
  return (
    <Icon
      role="img"
      aria-label={`Used space: ${trendText(trend, growth)}`}
      className={cn(
        "size-3.5 shrink-0",
        trend === "Up" ? "text-foreground" : "text-muted-foreground"
      )}
    />
  )
}

// A drive list for a tooltip: "C: 55% free", "L: 18% free, full in 2 days".
const driveLines = (row: HealthRow) => drivesDetail(row.drives).split(" · ")

// The worst group's problem in a few words, such as "Not syncing" or
// "95 min behind".
function haLabel(row: HealthRow) {
  const all = [row.ha, ...row.moreHa].filter(({ kind }) => kind !== "None")
  const bad = all
    .filter(({ state }) => state !== "OK")
    .sort((a, b) => healthRank(b.state) - healthRank(a.state))[0]
  if (!bad) return undefined
  const { rpoMinutes, rpoTarget } = bad
  if (
    rpoMinutes !== undefined &&
    rpoTarget !== undefined &&
    rpoMinutes > rpoTarget
  )
    return `${rpoMinutes} min behind`
  if (bad.replicas.some(({ state }) => state === "Not synchronizing"))
    return "Not syncing"
  const queued = Math.max(...bad.replicas.map(({ queueMb }) => queueMb))
  if (queued > 0) return `${(queued / 1024).toFixed(1)} GB queued`
  return healthLabel(bad.state)
}

function backupLabel({ lastData, lastLog, dataState, logState }: BackupHealth) {
  if (!lastData) return "No data backup"
  return healthRank(logState) > healthRank(dataState) && lastLog
    ? `Last log backup ${age(lastLog)} ago`
    : `Last data backup ${age(lastData)} ago`
}

function backupLines({ lastData, lastLog }: BackupHealth) {
  return [
    `Full or differential: ${lastData ? `${age(lastData)} ago` : "never"}`,
    lastLog ? `Log: ${age(lastLog)} ago` : "Log: none, simple recovery model",
    `Targets: data within ${backupLimits.dataWarningHours} hr, logs within ${backupLimits.logWarningMinutes} min`,
  ]
}

const snoozeLine = (snooze: Snooze) =>
  `Snoozed through ${lastDay(snooze)} by ${personName(snooze.byId)}: ${snooze.reason}`

// One area of a row: a dot, with the problem in a few words and the detail
// in a tooltip. It links to the tab with the detail. A snoozed problem
// still shows, faded, with a bell.
function areaCell({
  to,
  state,
  label,
  extra,
  lines,
  snooze,
}: {
  to: string
  state: HealthState
  label?: string
  extra?: ReactNode
  lines: string[]
  snooze?: Snooze
}) {
  const problem = state !== "OK" && label
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link
            to={to}
            // The row would open the server's page.
            onClick={(event) => event.stopPropagation()}
          />
        }
        className={cn(
          "flex w-fit max-w-full min-w-0 items-center gap-2 rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring",
          snooze && "opacity-60"
        )}
      >
        <HealthIcon
          state={state}
          label={
            problem ? `${healthLabel(state)}: ${label}` : healthLabel(state)
          }
        />
        {extra}
        {snooze && (
          <BellOffIcon
            role="img"
            aria-label="Snoozed"
            className="size-3.5 shrink-0 text-muted-foreground"
          />
        )}
      </TooltipTrigger>
      <TooltipContent className="flex-col items-start gap-0.5">
        {problem && <span className="font-semibold">{label}</span>}
        {[...lines, ...(snooze ? [snoozeLine(snooze)] : [])].map((line) => (
          <span key={line}>{line}</span>
        ))}
      </TooltipContent>
    </Tooltip>
  )
}

// Planned work as a gray wrench by the server's name, with the change in a
// tooltip.
function maintenanceMark({ label, change }: Maintenance) {
  const lines = change
    ? [
        change.title,
        `${formatTime(change.start)} to ${change.end.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`,
        `Owner: ${personName(change.ownerId)}`,
      ]
    : ["Planned maintenance, so its problems are set aside"]
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span tabIndex={0} />}
        className="cursor-default rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <WrenchIcon
          role="img"
          aria-label={label}
          className="size-3.5 text-muted-foreground"
        />
      </TooltipTrigger>
      <TooltipContent className="flex-col items-start gap-0.5">
        <span className="font-semibold">{label}</span>
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </TooltipContent>
    </Tooltip>
  )
}

// Under a day is fresh, up to a week is getting old, and past that the
// problem is stuck.
function ageState(since: Date): HealthState {
  const days = (Date.now() - since.getTime()) / (24 * 60 * 60 * 1000)
  return days < 1 ? "OK" : days <= 7 ? "Warning" : "Critical"
}

const environmentRank: Record<string, number> = {
  Production: 0,
  UAT: 1,
  Development: 2,
}
const criticalityRank: Record<string, number> = { High: 0, Medium: 1, Low: 2 }

const dot = (state: HealthState) => <HealthIcon state={state} />

const plainLabel = (state: HealthState, label: string) =>
  state === "OK" ? undefined : label

// Each cell links to the tab with its detail: the server's own tabs for
// disk, its default instance's for HA/DR, jobs, backups and security.
export function healthColumns(
  platform: Platform,
  actions: SnoozeActions
): HealthColumn[] {
  const server = (name: string, tab: string) => serverPath(platform, name, tab)
  // The default instance has the server's name.
  const instance = (name: string, tab: string) =>
    instancePath(platform, name, tab)

  return [
    {
      ...column("name", "Server", 130, {
        cell: ({ name, maintenance }) => (
          <span className="flex items-center gap-2">
            <CellLink to={serverPath(platform, name)}>{name}</CellLink>
            {maintenance && maintenanceMark(maintenance)}
          </span>
        ),
      }),
      enableHiding: false,
    },
    {
      ...statusColumn<HealthRow>(healthColors),
      // The worst open problem; Critical sorts above Warning when
      // descending.
      accessorFn: ({ action }) => healthRank(action),
      cell: ({ row }) => dot(row.original.action),
    },
    {
      ...column("reachable", "Online", 80, {
        centered: true,
        // DOME only knows it can't connect: the server may be up behind a
        // firewall change or an expired login.
        fullTitle: "Online: DOME can connect",
        cell: (row) =>
          areaCell({
            to: serverPath(platform, row.name),
            state: row.states.reachable,
            label: `Offline for ${age(row.lastChecked)}`,
            lines: row.reachable
              ? [`Online, checked ${age(row.lastChecked)} ago`]
              : [`DOME hasn't connected since ${formatTime(row.lastChecked)}`],
            snooze: row.snoozed.reachable,
          }),
      }),
      // Offline first when descending.
      accessorFn: ({ reachable }) => (reachable ? 0 : 1),
    },
    {
      ...column("environment", "Environment", 110, {
        centered: true,
        cell: ({ environment }) => <EnvBadge environment={environment} />,
      }),
      // Production first when ascending.
      accessorFn: ({ environment }) => environmentRank[environment] ?? 3,
    },
    column("version", "Version", 90, { centered: true }),
    column("application", "App", 130, {
      centered: true,
      fullTitle: "Application",
    }),
    column("owner", "Owner", 125, { centered: true }),
    {
      ...column("criticality", "Crit", 75, {
        centered: true,
        fullTitle: "Criticality",
      }),
      // High first when ascending.
      accessorFn: ({ criticality }) => criticalityRank[criticality] ?? 3,
    },
    {
      ...column("storage", "Disk", 120, {
        centered: true,
        fullTitle: "Disk space and trend",
        cell: (row) =>
          areaCell({
            to: server(row.name, "storage"),
            state: row.storage,
            label: diskSummary(row.drives),
            extra: trendArrow(row.diskTrend, row.growthGbPerDay),
            lines: [
              ...driveLines(row),
              `Used space: ${trendText(row.diskTrend, row.growthGbPerDay)}`,
            ],
            snooze: row.snoozed.disk,
          }),
      }),
      id: "disk",
      // Worst first, then the least free space.
      accessorFn: ({ storage, freePct }) =>
        healthRank(storage) * 1000 + (100 - freePct),
    },
    {
      ...column("haSummary", "HA/DR", 100, {
        centered: true,
        fullTitle: "High availability and DR",
        cell: (row) =>
          row.ha.kind === "None" ? (
            <span
              className="text-muted-foreground"
              title="No availability group or log shipping"
            >
              —
            </span>
          ) : (
            areaCell({
              to: instance(row.name, "ha"),
              state: row.ha.state,
              label: haLabel(row),
              lines: [row.haSummary, ...row.haDetail.split("\n")],
              snooze: row.snoozed.ha,
            })
          ),
      }),
      accessorFn: ({ ha }) => healthRank(ha.state),
    },
    {
      ...column("name", "Jobs", 90, {
        centered: true,
        fullTitle: "Jobs and failures",
        cell: (row) => {
          const { total, failed, overdue } = row.jobs
          return areaCell({
            to: instance(row.name, "jobs"),
            state: row.jobState,
            label:
              failed > 0
                ? `${plural(failed, "job")} failed`
                : `${plural(overdue, "job")} overdue`,
            lines: [`${total} jobs: ${failed} failed, ${overdue} overdue`],
            snooze: row.snoozed.jobs,
          })
        },
      }),
      id: "jobs",
      // Most failures first, then the most jobs.
      accessorFn: ({ jobs }) => jobs.failed * 1000 + jobs.overdue * 10,
    },
    {
      ...column("name", "Backups", 100, {
        centered: true,
        fullTitle: "Latest good backups",
        cell: (row) =>
          areaCell({
            to: instance(row.name, "databases"),
            state: row.backups.state,
            label: backupLabel(row.backups),
            lines: backupLines(row.backups),
            snooze: row.snoozed.backups,
          }),
      }),
      id: "backups",
      accessorFn: ({ backups }) => healthRank(backups.state),
    },
    {
      ...column("findings", "Security", 90, {
        centered: true,
        fullTitle: "Security findings",
        cell: (row) => {
          const failed = row.checks.filter(({ passed }) => !passed)
          return areaCell({
            to: instance(row.name, "security"),
            state: row.security,
            label: plainLabel(
              row.security,
              `${plural(failed.length, "check")} failed`
            ),
            lines: failed.length
              ? failed.map(({ check, severity }) => `${severity}: ${check}`)
              : ["All checks pass"],
            snooze: row.snoozed.security,
          })
        },
      }),
    },
    {
      ...column("name", "Age", 70, {
        centered: true,
        fullTitle: "Age: how long the oldest problem has been open",
        cell: ({ openSince, isNew }) => {
          if (!openSince)
            return <span className="text-muted-foreground">—</span>
          const state = ageState(openSince)
          return (
            <Tooltip>
              <TooltipTrigger
                render={<span tabIndex={0} />}
                className="cursor-default rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="text-muted-foreground">{age(openSince)}</span>
              </TooltipTrigger>
              <TooltipContent className="flex-col items-start gap-0.5">
                <span className="font-semibold">
                  Open since {formatTime(openSince)}
                </span>
                {isNew && state !== "OK" && (
                  <span>Another problem started in the last day</span>
                )}
              </TooltipContent>
            </Tooltip>
          )
        },
      }),
      id: "openSince",
      accessorFn: ({ openSince }) => openSince?.getTime() ?? 0,
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => <RowMenu row={row.original} {...actions} />,
      size: 50,
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
    },
  ]
}
