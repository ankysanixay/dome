import { useMemo } from "react"
import { useNavigate } from "react-router-dom"

import { CellLink, EnvBadge } from "@/components/grid/cells"
import { gridColumn } from "@/components/grid/column"
import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { formatTime } from "@/lib/dates"
import { formatMinutes, formatSize } from "@/lib/format"
import { instancePath, jobRunPath } from "@/lib/navigation"
import type { Platform } from "@/mocks/platforms"
import { jobActivity, type JobActivity } from "@/mocks/job-runs"
import { JobStatusIcon } from "@/pages/platform/jobs/job-status-icon"

const phoneColumns = ["instance", "status", "task"]
// Job and Schedule are hidden so the grid fits without scrolling sideways:
// Category and Type say what the job is, and Next Run when it runs.
const hiddenColumns = [
  "job",
  "schedule",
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
    column("status", "Status", 85, {
      centered: true,
      cell: ({ status }) => <JobStatusIcon status={status} />,
    }),
    column("category", "Category", 110, { centered: true }),
    column("task", "Type", 130, {
      centered: true,
      cell: ({ instance, task }) => (
        <CellLink to={jobRunPath(platform, instance, task)}>{task}</CellLink>
      ),
    }),
    column("job", "Job", 190),
    column("environment", "Environment", 110, {
      centered: true,
      cell: ({ environment }) => <EnvBadge environment={environment} />,
    }),
    column("version", "Version", 90, { centered: true }),
    column("application", "App", 130, {
      centered: true,
      fullTitle: "Application",
    }),
    column("owner", "Owner", 125, { centered: true }),
    column("schedule", "Schedule", 120, { centered: true }),
    column("lastRun", "Last Run", 130, {
      centered: true,
      cell: ({ lastRun }) => formatTime(lastRun),
    }),
    column("minutes", "Duration", 95, {
      centered: true,
      cell: ({ minutes }) => formatMinutes(minutes),
    }),
    column("sizeGb", "Size", 85, {
      centered: true,
      cell: ({ sizeGb }) => formatSize(sizeGb),
    }),
    column("lastSuccess", "Last Success", 130, {
      centered: true,
      cell: ({ lastSuccess }) => formatTime(lastSuccess),
    }),
    column("nextRun", "Next Run", 130, {
      centered: true,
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
      autoWidth
      onRowClick={({ instance, task }) =>
        navigate(jobRunPath(platform, instance, task))
      }
    />
  )
}
