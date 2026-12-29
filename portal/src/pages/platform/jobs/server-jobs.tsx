import { useMemo, useState, type ReactNode } from "react"
import {
  EllipsisIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { CellLink } from "@/components/grid/cells"
import { gridColumn } from "@/components/grid/column"
import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { Badge } from "@/components/reui/badge"
import { Button } from "@/components/ui/button"
import { SummaryCard } from "@/components/summary-card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatTime, timeAgo } from "@/lib/dates"
import { jobRunPath } from "@/lib/navigation"
import type { Platform } from "@/mocks/platforms"
import {
  addJob,
  definitionOf,
  removeJob,
  restoreJob,
  setJobEnabled,
  jobNameOf,
  suggestedJobName,
  useServerJobs,
  type Server,
  type ServerJob,
} from "@/mocks/job-assignments"
import {
  jobCategories,
  jobLibrary,
  type JobCategory,
  scriptNameFor,
} from "@/mocks/job-library"
import { jobActivity } from "@/mocks/job-runs"
import { JobFields } from "@/pages/platform/jobs/job-fields"
import { useJobChoice } from "@/pages/platform/jobs/use-job-choice"
import { JobCategoryIcon } from "@/pages/platform/jobs/job-category-icon"
import { JobStatusIcon } from "@/pages/platform/jobs/job-status-icon"
import type { JobStatus } from "@/mocks/jobs"

// Adding a job, or editing one: the same fields either way. Editing can
// also delete the job. Used on an instance's Jobs tab and a job's page.
export function JobForm({
  platform,
  server,
  jobs,
  editing,
  onDone,
  onDeleted = onDone,
}: {
  platform: Platform
  server: Server
  // The server's jobs.
  jobs: ServerJob[]
  editing?: ServerJob
  onDone: () => void
  // After a delete, such as leaving the deleted job's page.
  onDeleted?: () => void
}) {
  const choice = useJobChoice(
    platform,
    [server],
    jobs
      .filter(({ id }) => id !== editing?.id)
      .map(({ definitionId }) => definitionId),
    editing && {
      definition: definitionOf(platform, editing),
      schedule: editing.schedule,
      name: editing.name,
    }
  )
  const { definition, schedule, name } = choice
  // Another job of the same type, which this one would replace.
  const other = jobs.find(
    ({ id, type }) => type === definition?.type && id !== editing?.id
  )
  const isSame = !editing && other?.definitionId === definition?.id
  const unchanged =
    editing &&
    editing.definitionId === definition?.id &&
    editing.schedule === schedule.trim() &&
    (editing.name ?? "") === name.trim()

  function save() {
    if (!definition) return
    // A new type moves the job: drop the old one first.
    if (editing && editing.type !== definition.type)
      removeJob(platform, editing)
    addJob(platform, [server], definition, schedule.trim(), name.trim())
    if (editing && !editing.enabled)
      setJobEnabled(
        platform,
        { ...editing, id: `${server.name}/${definition.type}` },
        false
      )
    toast.success(
      editing
        ? `Saved ${name.trim() || suggestedJobName(definition.type, schedule.trim())}`
        : other
          ? `${definition.name} replaced ${definitionOf(platform, other).name}`
          : `Added ${definition.name}`
    )
    onDone()
  }

  function remove() {
    if (!editing) return
    removeJob(platform, editing)
    toast.success(`Deleted ${jobNameOf(editing)}`, {
      action: { label: "Undo", onClick: () => restoreJob(platform, editing) },
    })
    onDeleted()
  }

  return (
    <SummaryCard
      title={editing ? `Edit ${jobNameOf(editing)}` : "Add job"}
      icon={editing ? PencilIcon : PlusIcon}
      className="bg-muted/50"
    >
      <JobFields
        choice={choice}
        servers={[server]}
        idPrefix={editing ? "edit-job" : "add-job"}
      />
      {other && (
        <p className="text-xs text-muted-foreground">
          {isSame
            ? "This server already runs this job."
            : `Replaces ${definitionOf(platform, other).name}: a server runs one ${other.type} job.`}
        </p>
      )}
      <div className="flex items-center gap-2">
        {editing && (
          <Button variant="destructive" size="sm" onClick={remove}>
            <Trash2Icon />
            Delete
          </Button>
        )}
        <div className="ms-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={onDone}>
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={!definition || isSame || unchanged || !schedule.trim()}
            onClick={save}
          >
            {editing ? "Save" : other ? "Replace job" : "Add job"}
          </Button>
        </div>
      </div>
    </SummaryCard>
  )
}

type JobRow = {
  id: string
  name: string
  category: JobCategory
  type: string
  schedule: string
  status: JobStatus | "Not run yet"
  lastRun?: Date
  nextRun?: Date
  script: string
  enabled: boolean
  job: ServerJob
}

const phoneColumns = ["name", "status", "actions"]
const hiddenColumns: string[] = []

function JobActions({
  platform,
  row,
  onEdit,
}: {
  platform: Platform
  row: JobRow
  onEdit: (id: string) => void
}) {
  const { job, name } = row
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${name}`}
            />
          }
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-36">
          <DropdownMenuItem
            onClick={() => setJobEnabled(platform, job, !job.enabled)}
          >
            {job.enabled ? <PauseIcon /> : <PlayIcon />}
            {job.enabled ? "Pause" : "Resume"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onEdit(job.id)}>
            <PencilIcon />
            Edit
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function jobColumns(
  platform: Platform,
  server: Server,
  onEdit: (id: string) => void
) {
  const instance = server.name
  const column = gridColumn<JobRow>
  const fixed = {
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
  }
  return [
    {
      ...column("name", "Job", 180, {
        cell: ({ name, type, category, enabled }) => (
          <span className="flex min-w-0 items-center gap-2">
            <JobCategoryIcon category={category} />
            <CellLink to={jobRunPath(platform, instance, type)}>
              {name}
            </CellLink>
            {!enabled && (
              <Badge variant="neutral-light" size="sm">
                Paused
              </Badge>
            )}
          </span>
        ),
      }),
      enableHiding: false,
    },
    column("status", "Status", 80, {
      centered: true,
      cell: ({ status }) =>
        status === "Not run yet" ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <JobStatusIcon status={status} />
        ),
    }),
    column("category", "Category", 110, { centered: true }),
    column("script", "Script", 220),
    column("schedule", "Schedule", 150),
    column("lastRun", "Last Run", 110, {
      cell: ({ lastRun }) => (lastRun ? timeAgo(lastRun) : "Not run yet"),
    }),
    column("nextRun", "Next Run", 110, {
      cell: ({ nextRun }) => (nextRun ? formatTime(nextRun) : "—"),
    }),
    {
      id: "actions",
      header: "",
      cell: ({ row }: { row: { original: JobRow } }) => (
        <JobActions platform={platform} row={row.original} onEdit={onEdit} />
      ),
      size: 80,
      ...fixed,
    },
  ]
}

const jobFilters: GridFilter<JobRow>[] = [
  { key: "category", title: "Category", value: (job) => job.category },
  { key: "status", title: "Status", value: (job) => job.status },
]

function JobsGrid({
  platform,
  server,
  jobs,
  actions,
  onEdit,
}: {
  platform: Platform
  server: Server
  jobs: ServerJob[]
  actions: ReactNode
  onEdit: (id: string) => void
}) {
  const order = jobLibrary[platform].map(({ type }) => type)
  const rows = useMemo(
    () =>
      [...jobs]
        // By category, then in library order, such as Full, Differential, Log.
        .sort(
          (a, b) =>
            jobCategories.indexOf(a.category) -
              jobCategories.indexOf(b.category) ||
            order.indexOf(a.type) - order.indexOf(b.type)
        )
        .map((job): JobRow => {
          const definition = definitionOf(platform, job)
          const run = jobActivity(platform).find(
            ({ id, definitionId }) =>
              id === job.id && definitionId === job.definitionId
          )
          return {
            id: job.id,
            name: jobNameOf(job),
            category: job.category,
            type: job.type,
            schedule: job.schedule,
            status: run?.status ?? "Not run yet",
            lastRun: run?.lastRun,
            nextRun: job.enabled ? run?.nextRun : undefined,
            script: scriptNameFor(definition, server.version),
            enabled: job.enabled,
            job,
          }
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [platform, jobs]
  )
  const columns = useMemo(
    () => jobColumns(platform, server, onEdit),
    [platform, server, onEdit]
  )
  const grid = useGrid({
    data: rows,
    columns,
    getRowId: (row) => row.id,
    filters: jobFilters,
    phoneColumns,
    hiddenColumns,
  })
  return (
    <GridCard {...grid.cardProps} noun="jobs" autoWidth actions={actions} />
  )
}

// Every job an instance runs, in one grid, with a way to add more.
export function ServerJobs({
  platform,
  server,
}: {
  platform: Platform
  // The instance, by the name its jobs are kept under.
  server: Server
}) {
  const all = useServerJobs(platform)
  const jobs = all.filter((job) => job.server === server.name)
  // The form open above the grid: adding, or editing a job by its ID.
  const [form, setForm] = useState<"add" | string | null>(null)
  const editing =
    form && form !== "add" ? jobs.find(({ id }) => id === form) : undefined
  const addButton = (
    <Button size="sm" disabled={form === "add"} onClick={() => setForm("add")}>
      <PlusIcon />
      Add job
    </Button>
  )

  return (
    <>
      {(form === "add" || editing) && (
        <JobForm
          // A fresh form for each job.
          key={form}
          platform={platform}
          server={server}
          jobs={jobs}
          editing={editing}
          onDone={() => setForm(null)}
        />
      )}
      <JobsGrid
        platform={platform}
        server={server}
        jobs={jobs}
        actions={addButton}
        onEdit={setForm}
      />
    </>
  )
}
