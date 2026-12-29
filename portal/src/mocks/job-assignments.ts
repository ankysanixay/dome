// The jobs each server runs, for the mockup. Every server starts with the
// jobs the default rules give it; changes last until the page reloads.
import { useSyncExternalStore } from "react"
import { subDays } from "date-fns"

import { backupJobs } from "@/mocks/backups"
import type { Platform } from "@/mocks/platforms"
import { inventory } from "@/mocks/inventory"
import {
  choicesFor,
  jobLibrary,
  supportsVersion,
  type JobCategory,
  type JobDefinition,
} from "@/mocks/job-library"
import { maintenanceJobs } from "@/mocks/maintenance"

export type Server = { name: string; version: string }

// One job on one server. The script, type and language come from the
// library job it points to, so a fix there reaches every server.
export type ServerJob = {
  // "server/type": a server runs one job of each type.
  id: string
  server: string
  definitionId: string
  category: JobCategory
  type: string
  schedule: string
  // What the team calls it. Unset means the suggested one, from the
  // schedule and type: see suggestedJobName.
  name?: string
  // Paused jobs stay set up but don't run.
  enabled: boolean
  addedBy: string
  addedAt: Date
}

// The sample Backup and Maintenance jobs, by "server/type".
const sampleJobs = new Map(
  [...Object.values(backupJobs), ...Object.values(maintenanceJobs)].flatMap(
    (jobs) => jobs.map((job) => [job.id, job] as const)
  )
)

// The schedule lives in Control-M; this is the one the sample jobs use.
export function defaultSchedule({ platform, type, schedule }: JobDefinition) {
  if (schedule) return schedule
  const sample = [...backupJobs[platform], ...maintenanceJobs[platform]].find(
    (job) => job.task === type
  )
  return sample?.schedule ?? "Daily 12:00 AM"
}

// What the default rules give a server for one type of job: the first
// library job that supports its version. Backups and Maintenance follow
// the sample jobs, so some servers go without, such as Log on Development.
export function defaultDefinition(
  platform: Platform,
  server: Server,
  type: string
) {
  const choice = choicesFor(platform, type, server.version)[0]
  const hasSamples =
    choice?.category === "Backup" || choice?.category === "Maintenance"
  if (hasSamples && !sampleJobs.has(`${server.name}/${type}`)) return undefined
  return choice
}

const jobTypes = (platform: Platform) => [
  ...new Set(jobLibrary[platform].map(({ type }) => type)),
]

const added = subDays(new Date(), 120)

function defaults(platform: Platform): ServerJob[] {
  return inventory[platform].flatMap((server) =>
    jobTypes(platform).flatMap((type) => {
      const definition = defaultDefinition(platform, server, type)
      if (!definition) return []
      return [
        {
          id: `${server.name}/${type}`,
          server: server.name,
          definitionId: definition.id,
          category: definition.category,
          type,
          schedule:
            sampleJobs.get(`${server.name}/${type}`)?.schedule ??
            defaultSchedule(definition),
          enabled: true,
          addedBy: "Default rules",
          addedAt: added,
        },
      ]
    })
  )
}

// Built on first use, then replaced on every change.
const lists: Partial<Record<Platform, ServerJob[]>> = {}
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function serverJobs(platform: Platform) {
  return (lists[platform] ??= defaults(platform))
}

function update(platform: Platform, jobs: ServerJob[]) {
  lists[platform] = jobs
  listeners.forEach((listener) => listener())
}

// Every job on a platform's servers; re-renders when they change.
export const useServerJobs = (platform: Platform) =>
  useSyncExternalStore(subscribe, () => serverJobs(platform))

export const definitionOf = (platform: Platform, { definitionId }: ServerJob) =>
  jobLibrary[platform].find(({ id }) => id === definitionId)!

// Adds a library job to servers. A server already running a job of the same
// type gets the new one instead; servers on other versions are skipped.
export function addJob(
  platform: Platform,
  servers: Server[],
  definition: JobDefinition,
  schedule: string,
  name?: string
) {
  const fits = servers.filter(({ version }) =>
    supportsVersion(definition, version)
  )
  const ids = new Set(fits.map(({ name }) => `${name}/${definition.type}`))
  const current = serverJobs(platform)
  const replaced = current.filter(
    ({ id, definitionId }) => ids.has(id) && definitionId !== definition.id
  ).length
  const jobs = fits.map((server): ServerJob => ({
    id: `${server.name}/${definition.type}`,
    server: server.name,
    definitionId: definition.id,
    category: definition.category,
    type: definition.type,
    schedule,
    name: name || undefined,
    enabled: true,
    addedBy: "You",
    addedAt: new Date(),
  }))
  update(platform, [...current.filter(({ id }) => !ids.has(id)), ...jobs])
  return { added: fits.length, replaced, skipped: servers.length - fits.length }
}

// A name from how often a job runs and what it does: Weekly Full, Daily
// Differential, Log every 15 min.
export function suggestedJobName(type: string, schedule: string) {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
  if (days.some((day) => schedule.startsWith(day))) return `Weekly ${type}`
  if (schedule.startsWith("Daily")) return `Daily ${type}`
  if (schedule.startsWith("Monthly")) return `Monthly ${type}`
  if (schedule.startsWith("Every")) return `${type} ${schedule.toLowerCase()}`
  return type
}

export const jobNameOf = ({ name, type, schedule }: ServerJob) =>
  name ?? suggestedJobName(type, schedule)

export function removeJob(platform: Platform, job: ServerJob) {
  update(
    platform,
    serverJobs(platform).filter(({ id }) => id !== job.id)
  )
}

// Puts back a job, such as one removed by mistake.
export function restoreJob(platform: Platform, job: ServerJob) {
  update(platform, [
    ...serverJobs(platform).filter(({ id }) => id !== job.id),
    job,
  ])
}

export function setJobEnabled(
  platform: Platform,
  job: ServerJob,
  enabled: boolean
) {
  update(
    platform,
    serverJobs(platform).map((other) =>
      other.id === job.id ? { ...other, enabled } : other
    )
  )
}
