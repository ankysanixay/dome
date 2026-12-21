import { FileCodeIcon, SearchXIcon } from "lucide-react"
import { Link, useParams } from "react-router-dom"

import { DetailSection } from "@/components/detail-section"
import { DetailList, type Detail } from "@/components/detail-list"
import { EmptyState } from "@/components/empty-state"
import { StatusLabel } from "@/components/grid/cells"
import { PageHeader, type Crumb } from "@/components/page-header"
import { Badge } from "@/components/reui/badge"
import { Button } from "@/components/ui/button"
import { formatTime } from "@/lib/dates"
import { formatMinutes, formatSize } from "@/lib/format"
import { instancePath, navPage, scriptLink } from "@/lib/navigation"
import { jobLibrary } from "@/mocks/job-library"
import { jobActivity, type JobActivity } from "@/mocks/job-runs"
import type { Platform } from "@/mocks/platforms"
import { TextLink } from "@/pages/platform/inventory/object-page"
import { jobBadges, jobColors } from "@/pages/platform/jobs/status"

function JobSection({
  platform,
  job,
}: {
  platform: Platform
  job: JobActivity
}) {
  const definition = jobLibrary[platform].find(
    ({ id }) => id === job.definitionId
  )
  const latest = definition?.history[0]
  const details: Detail[] = [
    ["Category", job.category],
    ["Type", job.task],
    ["Schedule", job.schedule],
    ["Last run", formatTime(job.lastRun)],
    ["Took", formatMinutes(job.minutes)],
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
    <DetailSection
      title="Job"
      aside={
        definition && (
          <Button
            variant="outline"
            size="sm"
            render={<Link to={scriptLink(platform, definition.id)} />}
          >
            <FileCodeIcon />
            Script
          </Button>
        )
      }
    >
      <DetailList details={details} />
    </DetailSection>
  )
}

function RunsSection({ job }: { job: JobActivity }) {
  return (
    <DetailSection
      title="Recent runs"
      aside={
        <span className="text-xs text-muted-foreground">Newest first</span>
      }
    >
      <ul className="flex flex-col gap-2 text-xs">
        {job.runs.map(({ start, result, minutes }) => (
          <li
            key={start.getTime()}
            className="grid grid-cols-[1fr_auto_3.5rem] items-center gap-3"
          >
            <StatusLabel label={result} color={jobColors[result]} />
            <span className="text-muted-foreground">{formatTime(start)}</span>
            <span className="text-right">{formatMinutes(minutes)}</span>
          </li>
        ))}
      </ul>
    </DetailSection>
  )
}

// One job on one server: its latest run, the runs before it, and where it
// runs. Opened from the Jobs page's Activity tab.
export default function JobRunPage({ platform }: { platform: Platform }) {
  const { instance = "", task = "" } = useParams()
  const job = jobActivity(platform).find(
    (run) => run.instance === instance && run.task === task
  )
  const jobs = navPage(platform, "Jobs")
  const jobsCrumb: Crumb = { label: "Jobs", to: jobs.path }
  const noun = platform === "Snowflake" ? "Account" : "Server"

  if (!job) {
    return (
      <>
        <PageHeader section={platform} crumbs={[jobsCrumb]} title={task} />
        <EmptyState icon={SearchXIcon} title={`No ${task} job on ${instance}`}>
          It may have been removed.{" "}
          <TextLink to={jobs.path}>Back to Jobs</TextLink>
        </EmptyState>
      </>
    )
  }

  const server = instancePath(platform, job.instance, "jobs")
  return (
    <>
      <PageHeader
        section={platform}
        crumbs={[jobsCrumb, { label: job.instance, to: server }]}
        title={job.task}
        status={
          <Badge variant={jobBadges[job.status]} size="sm">
            {job.status}
          </Badge>
        }
        subtitle={`${job.job} · ${job.category} · ${job.environment}`}
      />
      <p className="text-sm">{job.message}</p>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <JobSection platform={platform} job={job} />
        <div className="flex flex-col gap-4">
          <RunsSection job={job} />
          <DetailSection
            title={noun}
            aside={<TextLink to={server}>All its jobs</TextLink>}
          >
            <DetailList
              details={[
                ["Name", job.instance],
                ["Version", job.version],
                ["Environment", job.environment],
                ["Application", job.application],
                ["Owner", job.owner],
              ]}
            />
          </DetailSection>
        </div>
      </div>
    </>
  )
}
