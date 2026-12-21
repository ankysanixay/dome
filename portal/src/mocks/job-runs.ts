// Sample run history for every category of job, for the Activity tab.
// All of it is made up.
import { backupJobs } from "@/mocks/backups"
import type { Platform } from "@/mocks/platforms"
import { defaultDefinition } from "@/mocks/job-assignments"
import {
  choicesFor,
  jobLibrary,
  type JobCategory,
  type JobDefinition,
} from "@/mocks/job-library"
import {
  buildJobs,
  parseSchedule,
  type Job,
  type Problems,
  type Task,
} from "@/mocks/jobs"
import { maintenanceJobs } from "@/mocks/maintenance"

// The latest run of one job on one server.
export type JobActivity = Job & {
  category: JobCategory
  // The library job that ran.
  job: string
  definitionId?: string
  // Backups only.
  sizeGb?: number
  destination?: string
  retention?: string
}

const errors: Partial<Record<JobCategory, string>> = {
  Monitoring: "Couldn't connect to the instance.",
  Security: "The DOME login can't read the security catalog.",
  General: "Timed out waiting for a lock.",
}

const problems: Problems = {
  "SQLPRD-064/Disk space": "Failed",
  "SQLUAT-030/Blocking": "Overdue",
  "SQLPRD-021/Orphaned users": "Failed",
  "SQLDEV-011/Configuration snapshot": "Running",
  "ORAPRD-008/Tablespace usage": "Failed",
  "PGPRD-004/Replication lag": "Failed",
}

// Categories other than Backup and Maintenance run on their library
// schedule, on every server they support.
function otherTasks(platform: Platform): Task[] {
  return jobLibrary[platform]
    .filter(({ schedule }) => schedule)
    .map((definition: JobDefinition) => ({
      task: definition.type,
      command: definition.name,
      when: parseSchedule(definition.schedule!),
      minutes: 1,
      error: errors[definition.category] ?? "The job failed.",
      appliesTo: (server) =>
        choicesFor(platform, definition.type, server.version).length > 0,
    }))
}

const severity: Job["status"][] = ["Failed", "Overdue", "Running", "Succeeded"]

function build(platform: Platform): JobActivity[] {
  const categories = new Map(
    jobLibrary[platform].map(({ type, category }) => [type, category])
  )
  return [
    ...backupJobs[platform],
    ...maintenanceJobs[platform],
    ...buildJobs(platform, otherTasks(platform), problems),
  ]
    .map((job): JobActivity => {
      const definition = defaultDefinition(
        platform,
        { name: job.instance, version: job.version },
        job.task
      )
      return {
        ...job,
        category: categories.get(job.task) ?? "General",
        job: definition?.name ?? job.command,
        definitionId: definition?.id,
      }
    })
    .sort(
      (a, b) =>
        severity.indexOf(a.status) - severity.indexOf(b.status) ||
        a.instance.localeCompare(b.instance)
    )
}

const cache: Partial<Record<Platform, JobActivity[]>> = {}

export const jobActivity = (platform: Platform) =>
  (cache[platform] ??= build(platform))

export type JobCounts = { total: number; failed: number; overdue: number }

const countCache: Partial<Record<Platform, Map<string, JobCounts>>> = {}

// Each server's jobs across its instances, and how many failed or are
// overdue. A named instance is "SERVER\NAME".
export function jobCountsByServer(platform: Platform) {
  return (countCache[platform] ??= jobActivity(platform).reduce(
    (counts, { instance, status }) => {
      const server = instance.split("\\")[0]
      const entry = counts.get(server) ?? { total: 0, failed: 0, overdue: 0 }
      entry.total++
      if (status === "Failed") entry.failed++
      if (status === "Overdue") entry.overdue++
      return counts.set(server, entry)
    },
    new Map<string, JobCounts>()
  ))
}
