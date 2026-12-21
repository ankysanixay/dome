import { useState } from "react"
import { EllipsisIcon, FileCodeIcon, PlusIcon } from "lucide-react"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import { StatusLabel } from "@/components/grid/cells"
import { DetailSection } from "@/components/detail-section"
import { DotList } from "@/components/dot-list"
import { Badge } from "@/components/reui/badge"
import { Button } from "@/components/ui/button"
import { SectionLabel } from "@/components/section-label"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { plural } from "@/lib/format"
import { scriptLink } from "@/lib/navigation"
import type { Platform } from "@/mocks/platforms"
import {
  addJob,
  definitionOf,
  removeJob,
  restoreJob,
  setJobEnabled,
  useServerJobs,
  type Server,
  type ServerJob,
} from "@/mocks/job-assignments"
import { jobCategories, jobLibrary } from "@/mocks/job-library"
import { jobActivity } from "@/mocks/job-runs"
import { JobFields } from "@/pages/platform/jobs/job-fields"
import { useJobChoice } from "@/pages/platform/jobs/use-job-choice"
import { jobColors } from "@/pages/platform/jobs/status"

function AddJobForm({
  platform,
  server,
  jobs,
  onDone,
}: {
  platform: Platform
  server: Server
  // The server's jobs.
  jobs: ServerJob[]
  onDone: () => void
}) {
  const choice = useJobChoice(
    platform,
    [server],
    jobs.map(({ definitionId }) => definitionId)
  )
  const { definition, schedule } = choice
  const current = jobs.find(({ type }) => type === definition?.type)
  const isSame = current?.definitionId === definition?.id

  function add() {
    if (!definition) return
    addJob(platform, [server], definition, schedule.trim())
    toast.success(
      current
        ? `${definition.name} replaced ${definitionOf(platform, current).name}`
        : `Added ${definition.name}`
    )
    onDone()
  }

  return (
    <DetailSection muted aria-label="Add a job">
      <JobFields choice={choice} servers={[server]} idPrefix="add-job" />
      {current && (
        <p className="text-xs text-muted-foreground">
          {isSame
            ? "This server already runs this job."
            : `Replaces ${definitionOf(platform, current).name}: a server runs one ${current.type} job.`}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={!definition || isSame || !schedule.trim()}
          onClick={add}
        >
          {current && !isSame ? "Replace job" : "Add job"}
        </Button>
      </div>
    </DetailSection>
  )
}

function JobRow({ platform, job }: { platform: Platform; job: ServerJob }) {
  const definition = definitionOf(platform, job)
  const lastRun = jobActivity(platform).find(
    ({ id, definitionId }) => id === job.id && definitionId === job.definitionId
  )

  function remove() {
    removeJob(platform, job)
    toast.success(`Removed ${definition.name}`, {
      action: { label: "Undo", onClick: () => restoreJob(platform, job) },
    })
  }

  return (
    <li className="flex items-center gap-2 py-2">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium" title={definition.name}>
            {definition.name}
          </span>
          {!job.enabled && (
            <Badge variant="neutral-light" size="sm">
              Paused
            </Badge>
          )}
        </div>
        <DotList
          className="text-xs text-muted-foreground"
          items={[
            job.type,
            job.schedule,
            lastRun ? (
              <StatusLabel
                label={lastRun.status}
                color={jobColors[lastRun.status]}
                className="gap-1.5"
              />
            ) : (
              "Not run yet"
            ),
            `Script v${definition.history[0].number}`,
          ]}
        />
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Open the ${definition.name} script`}
        title="Open the script"
        render={<Link to={scriptLink(platform, definition.id)} />}
      >
        <FileCodeIcon />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${definition.name}`}
            />
          }
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-36">
          <DropdownMenuItem
            onClick={() => setJobEnabled(platform, job, !job.enabled)}
          >
            {job.enabled ? "Pause" : "Resume"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={remove}>
            Remove
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}

// Every job an instance runs, grouped by category, with a way to add more.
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
  const [adding, setAdding] = useState(false)
  const order = jobLibrary[platform].map(({ type }) => type)

  return (
    <>
      {adding ? (
        <AddJobForm
          platform={platform}
          server={server}
          jobs={jobs}
          onDone={() => setAdding(false)}
        />
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className="text-muted-foreground">{plural(jobs.length, "job")}</p>
          <Button size="sm" onClick={() => setAdding(true)}>
            <PlusIcon />
            Add job
          </Button>
        </div>
      )}
      {jobs.length === 0 && !adding && (
        <p className="rounded-lg border bg-card p-3 text-sm text-muted-foreground">
          No jobs yet. Add one from Scripts.
        </p>
      )}
      {jobCategories.map((category) => {
        const inCategory = jobs
          .filter((job) => job.category === category)
          // In library order, such as Full, Differential, Log.
          .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))
        if (!inCategory.length) return null
        return (
          <section
            key={category}
            aria-labelledby={`jobs-${category}`}
            className="rounded-lg border bg-card px-3 py-1"
          >
            <SectionLabel id={`jobs-${category}`} className="pt-2">
              {category}
            </SectionLabel>
            <ul className="divide-y">
              {inCategory.map((job) => (
                <JobRow key={job.id} platform={platform} job={job} />
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}
