import {
  CircleCheckIcon,
  CircleXIcon,
  ClockAlertIcon,
  ListChecksIcon,
  PencilIcon,
  LoaderCircleIcon,
  SearchXIcon,
  XIcon,
} from "lucide-react"
import { useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"

import type { Detail } from "@/components/detail-list"
import { EmptyState } from "@/components/empty-state"
import { gridColumn } from "@/components/grid/column"
import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { PageHeader, type Crumb } from "@/components/page-header"
import { Badge } from "@/components/reui/badge"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/reui/alert"
import { SummaryCard } from "@/components/summary-card"
import { Button } from "@/components/ui/button"
import { formatTime } from "@/lib/dates"
import { formatMinutes, formatSize } from "@/lib/format"
import { instancePath, navPage } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { useServerJobs } from "@/mocks/job-assignments"
import { jobLibrary } from "@/mocks/job-library"
import { jobActivity, type JobActivity } from "@/mocks/job-runs"
import type { JobRun } from "@/mocks/jobs"
import type { Platform } from "@/mocks/platforms"
import { FactList, TextLink } from "@/pages/platform/inventory/object-page"
import { JobForm } from "@/pages/platform/jobs/server-jobs"
import { jobBadges } from "@/pages/platform/jobs/status"

// Why the last run failed or is late, until it's dismissed. Opening
// another job shows its own.
function JobAlert({ job }: { job: JobActivity }) {
  const [dismissed, setDismissed] = useState(false)
  if (dismissed || (job.status !== "Failed" && job.status !== "Overdue"))
    return null
  const failed = job.status === "Failed"
  const Icon = failed ? CircleXIcon : ClockAlertIcon
  return (
    <Alert variant={failed ? "destructive" : "warning"}>
      <Icon />
      <AlertTitle>{failed ? "Last run failed" : "Overdue"}</AlertTitle>
      <AlertDescription>{job.message}</AlertDescription>
      <AlertAction>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Dismiss"
          onClick={() => setDismissed(true)}
        >
          <XIcon />
        </Button>
      </AlertAction>
    </Alert>
  )
}

// Where the job runs, then what it is.
function JobSection({
  platform,
  job,
  noun,
  schedule,
  onEdit,
}: {
  platform: Platform
  job: JobActivity
  // Server, or Account on Snowflake.
  noun: string
  // As set up now, which an edit may have changed.
  schedule: string
  // Unset when the job isn't set up to edit.
  onEdit?: () => void
}) {
  const definition = jobLibrary[platform].find(
    ({ id }) => id === job.definitionId
  )
  const latest = definition?.history[0]
  const details: Detail[] = [
    ["Category", job.category],
    ["Type", job.task],
    ["Schedule", schedule],
    ["Next run", formatTime(job.nextRun)],
    ["Last success", formatTime(job.lastSuccess)],
  ]
  if (job.category === "Backup") {
    details.push(
      ["Size", formatSize(job.sizeGb)],
      ["Kept for", job.retention ?? "—"],
      ["Destination", job.destination ?? "—"]
    )
  }
  if (definition && latest) {
    details.push(
      ["Script", `v${latest.number}, saved ${formatTime(latest.savedAt)}`],
      ["Control-M job", definition.controlM]
    )
  }
  return (
    <SummaryCard
      title="Job"
      icon={ListChecksIcon}
      className="bg-muted/50"
      action={
        onEdit && (
          <Button variant="outline" size="sm" onClick={onEdit}>
            <PencilIcon />
            Edit
          </Button>
        )
      }
    >
      <FactList
        className="sm:grid-cols-2"
        facts={[
          [
            noun,
            <TextLink to={instancePath(platform, job.instance, "jobs")}>
              {job.instance}
            </TextLink>,
          ],
          ["Version", job.version],
          ["Environment", job.environment],
          ["Application", job.application],
          ["Owner", job.owner],
        ]}
      />
      <FactList className="border-t pt-4 sm:grid-cols-2" facts={details} />
    </SummaryCard>
  )
}

const runIcons = {
  Succeeded: { Icon: CircleCheckIcon, color: "text-muted-foreground" },
  Running: { Icon: LoaderCircleIcon, color: "text-muted-foreground" },
  Missed: { Icon: ClockAlertIcon, color: "text-warning-foreground" },
  Failed: { Icon: CircleXIcon, color: "text-destructive" },
} satisfies Record<JobRun["result"], unknown>

function RunResult({ result }: { result: JobRun["result"] }) {
  const { Icon, color } = runIcons[result]
  return (
    <span className="flex items-center gap-2">
      <Icon aria-hidden className={cn("size-4 shrink-0", color)} />
      {result}
    </span>
  )
}

type RunRow = JobRun & { id: string; finished?: Date }

const runFilters: GridFilter<RunRow>[] = [
  { key: "result", title: "Result", value: (run) => run.result },
]

// Every run kept for the job, newest first.
function RunsGrid({ job }: { job: JobActivity }) {
  const rows = useMemo(
    () =>
      job.runs.map((run): RunRow => ({
        ...run,
        id: String(run.start.getTime()),
        finished:
          run.minutes > 0
            ? new Date(run.start.getTime() + run.minutes * 60_000)
            : undefined,
      })),
    [job]
  )
  const columns = useMemo(() => {
    const column = gridColumn<RunRow>
    return [
      column("result", "Result", 120, {
        cell: ({ result }) => <RunResult result={result} />,
      }),
      column("start", "Started", 150, {
        cell: ({ start }) => formatTime(start),
      }),
      column("finished", "Finished", 150, {
        cell: ({ finished, result }) =>
          finished
            ? formatTime(finished)
            : result === "Running"
              ? "Still running"
              : "—",
      }),
      column("minutes", "Took", 80, {
        centered: true,
        cell: ({ minutes }) => (minutes > 0 ? formatMinutes(minutes) : "—"),
      }),
    ]
  }, [])
  const grid = useGrid({
    data: rows,
    columns,
    getRowId: (run) => run.id,
    filters: runFilters,
    phoneColumns: ["result", "start"],
  })
  return <GridCard {...grid.cardProps} noun="runs" autoWidth />
}

// One job on one server: its latest run, the runs before it, and where it
// runs. Opened from the Jobs page's Activity tab.
export default function JobRunPage({ platform }: { platform: Platform }) {
  const { instance = "", task = "" } = useParams()
  const navigate = useNavigate()
  const all = useServerJobs(platform)
  const [editing, setEditing] = useState(false)
  const job = jobActivity(platform).find(
    (run) => run.instance === instance && run.task === task
  )
  const jobs = navPage(platform, "Jobs")
  const jobsCrumb: Crumb = { label: "Jobs", to: jobs.path }
  const noun = platform === "Snowflake" ? "Account" : "Server"

  if (!job) {
    return (
      <>
        <PageHeader crumbs={[jobsCrumb]} title={task} />
        <EmptyState icon={SearchXIcon} title={`No ${task} job on ${instance}`}>
          It may have been removed.{" "}
          <TextLink to={jobs.path}>Back to Jobs</TextLink>
        </EmptyState>
      </>
    )
  }

  const server = instancePath(platform, job.instance, "jobs")
  // The job as set up, which the form edits.
  const serverJobs = all.filter(({ server: name }) => name === job.instance)
  const setUp = serverJobs.find(({ id }) => id === job.id)
  return (
    <>
      <PageHeader
        crumbs={[jobsCrumb, { label: job.instance, to: server }]}
        title={job.task}
        status={
          <Badge variant={jobBadges[job.status]} size="sm">
            {job.status}
          </Badge>
        }
        subtitle={`${job.job} · ${job.category} · ${job.environment}`}
      />
      {editing && setUp && (
        <JobForm
          platform={platform}
          server={{ name: job.instance, version: job.version }}
          jobs={serverJobs}
          editing={setUp}
          onDone={() => setEditing(false)}
          onDeleted={() => navigate(server)}
        />
      )}
      {/* Its runs on the left; what the job is and where it runs on the
          right. */}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <JobAlert key={job.id} job={job} />
          <RunsGrid job={job} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <JobSection
            platform={platform}
            job={job}
            noun={noun}
            schedule={setUp?.schedule ?? job.schedule}
            onEdit={setUp && !editing ? () => setEditing(true) : undefined}
          />
        </div>
      </div>
    </>
  )
}
