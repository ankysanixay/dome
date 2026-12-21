import { useMemo } from "react"
import { useNavigate } from "react-router-dom"

import { CellLink, EnvBadge } from "@/components/grid/cells"
import { gridColumn, statusColumn } from "@/components/grid/column"
import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { formatTime } from "@/lib/dates"
import { formatMinutes, formatSize } from "@/lib/format"
import { instancePath, jobRunPath } from "@/lib/navigation"
import type { Platform } from "@/mocks/platforms"
import { jobActivity, type JobActivity } from "@/mocks/job-runs"
import { jobColors } from "@/pages/platform/jobs/status"

const phoneColumns = ["instance", "status", "task"]
const hiddenColumns = [
  "application",
  "owner",
  "sizeGb",
  "lastSuccess",
  "version",
]

const filters: GridFilter<JobActivity>[] = [
  { key: "status", title: "Status", value: (job) => job.status },
  { key: "category", title: "Category", value: (job) => job.category },
  { key: "task", title: "Type", value: (job) => job.task },
  { key: "environment", title: "Environment", value: (job) => job.environment },
]

function activityColumns(platform: Platform) {
  const column = gridColumn<JobActivity>
  return [
    {
      ...column(
        "instance",
        platform === "Snowflake" ? "Account" : "Instance",
        130,
        {
          cell: ({ instance }) => (
            <CellLink to={instancePath(platform, instance, "jobs")}>
              {instance}
            </CellLink>
          ),
        }
      ),
      enableHiding: false,
    },
    statusColumn<JobActivity>(jobColors),
    column("category", "Category", 110),
    column("task", "Type", 130, {
      cell: ({ instance, task }) => (
        <CellLink to={jobRunPath(platform, instance, task)}>{task}</CellLink>
      ),
    }),
    column("job", "Job", 190),
    column("environment", "Environment", 110, {
      cell: ({ environment }) => <EnvBadge environment={environment} />,
    }),
    column("version", "Version", 90),
    column("application", "App", 130, { fullTitle: "Application" }),
    column("owner", "Owner", 125),
    column("schedule", "Schedule", 120),
    column("lastRun", "Last Run", 130, {
      cell: ({ lastRun }) => formatTime(lastRun),
    }),
    column("minutes", "Duration", 95, {
      cell: ({ minutes }) => formatMinutes(minutes),
    }),
    column("sizeGb", "Size", 85, {
      cell: ({ sizeGb }) => formatSize(sizeGb),
    }),
    column("lastSuccess", "Last Success", 130, {
      cell: ({ lastSuccess }) => formatTime(lastSuccess),
    }),
    column("nextRun", "Next Run", 130, {
      cell: ({ nextRun }) => formatTime(nextRun),
    }),
  ]
}

// The latest run of every job on a platform's servers.
// Clicking one opens the run's page.
export function ActivityGrid({ platform }: { platform: Platform }) {
  const navigate = useNavigate()
  const columns = useMemo(() => activityColumns(platform), [platform])
  const grid = useGrid({
    data: jobActivity(platform),
    columns,
    getRowId: (job) => job.id,
    filters,
    phoneColumns,
    hiddenColumns,
    pinStart: ["instance"],
  })

  return (
    <GridCard
      {...grid.cardProps}
      noun="runs"
      onRowClick={({ instance, task }) =>
        navigate(jobRunPath(platform, instance, task))
      }
    />
  )
}
