// Builds sample scheduled jobs, one per task on each inventory instance.
import {
  add,
  addHours,
  getDay,
  startOfDay,
  sub,
  subMinutes,
  type Duration,
} from "date-fns"

import type { Platform } from "@/mocks/platforms"
import { inventory, type InventoryItem } from "@/mocks/inventory"

export type JobStatus = "Failed" | "Overdue" | "Running" | "Succeeded"

// How many past runs each job keeps.
export const RUN_HISTORY = 30

export type JobRun = {
  start: Date
  result: "Succeeded" | "Failed" | "Running" | "Missed"
  // Zero if it didn't run or hasn't finished.
  minutes: number
}

export type Job = {
  id: string
  instance: string
  // The platform version, such as 2019.
  version: string
  environment: string
  application: string
  owner: string
  task: string
  // What the task runs.
  command: string
  schedule: string
  status: JobStatus
  message: string
  lastRun: Date
  lastSuccess: Date
  nextRun: Date
  minutes: number
  // Newest first.
  runs: JobRun[]
}

type When = {
  label: string
  // The latest time it should have started.
  latest: Date
  every: Duration
}

export type Task = {
  task: string
  command: string
  when: When
  minutes: number
  error: string
  // Leave out if it runs on every instance.
  appliesTo?: (instance: InventoryItem) => boolean
}

// Jobs that aren't fine, by "instance/task".
export type Problems = Record<string, Exclude<JobStatus, "Succeeded">>

const now = new Date()

const hourLabel = (hour: number) =>
  `${hour % 12 || 12}:00 ${hour < 12 ? "AM" : "PM"}`

export function daily(hour: number): When {
  const start = addHours(startOfDay(now), hour)
  return {
    label: `Daily ${hourLabel(hour)}`,
    latest: start > now ? sub(start, { days: 1 }) : start,
    every: { days: 1 },
  }
}

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const

export function weekly(day: (typeof weekdays)[number], hour: number): When {
  let { latest } = daily(hour)
  while (getDay(latest) !== weekdays.indexOf(day)) {
    latest = sub(latest, { days: 1 })
  }
  return { label: `${day} ${hourLabel(hour)}`, latest, every: { days: 7 } }
}

// Reads a schedule label, such as "Mon 6:00 AM" or "Every 5 min".
export function parseSchedule(label: string): When {
  const minutes = label.match(/^Every (\d+) min$/)
  if (minutes) return everyMinutes(Number(minutes[1]))
  if (label === "Hourly") return everyMinutes(60)
  const [, day, hour, half] = label.match(/^(\w+) (\d+):00 (AM|PM)$/) ?? []
  if (!day) return daily(0)
  const hours = (Number(hour) % 12) + (half === "PM" ? 12 : 0)
  return day === "Daily"
    ? daily(hours)
    : weekly(day as (typeof weekdays)[number], hours)
}

export function everyMinutes(minutes: number): When {
  const step = minutes * 60 * 1000
  return {
    label: minutes === 60 ? "Hourly" : `Every ${minutes} min`,
    latest: new Date(Math.floor(now.getTime() / step) * step),
    every: { minutes },
  }
}

function messageFor(status: JobStatus, error: string) {
  if (status === "Failed") return error
  if (status === "Overdue") return "The last scheduled run didn't start."
  if (status === "Running") return "Started by hand after a failed run."
  return "Finished without errors."
}

function buildRuns(
  { when, minutes: typical }: Task,
  status: JobStatus,
  seed: number
): JobRun[] {
  const latestResult =
    status === "Succeeded"
      ? "Succeeded"
      : status === "Overdue"
        ? "Missed"
        : "Failed"

  let start = when.latest
  const runs = Array.from({ length: RUN_HISTORY }, (_, age): JobRun => {
    if (age > 0) start = sub(start, when.every)
    // Now and then an older run failed too.
    const result =
      age === 0
        ? latestResult
        : (seed * 5 + age * 7) % 23 === 0
          ? "Failed"
          : "Succeeded"
    const full = Math.ceil(typical * (0.8 + ((seed * 7 + age * 3) % 20) / 50))
    // Failed runs stop early.
    const minutes = { Succeeded: full, Failed: Math.ceil(full / 3), Missed: 0 }
    return { start, result, minutes: minutes[result] }
  })

  return status === "Running"
    ? [{ start: subMinutes(now, 25), result: "Running", minutes: 0 }, ...runs]
    : runs
}

const severity: JobStatus[] = ["Failed", "Overdue", "Running", "Succeeded"]

// Jobs that need attention come first.
export function buildJobs(
  platform: Platform,
  tasks: Task[],
  problems: Problems
): Job[] {
  return inventory[platform]
    .flatMap((instance, index) =>
      tasks
        .filter(({ appliesTo }) => !appliesTo || appliesTo(instance))
        .map((task): Job => {
          const id = `${instance.name}/${task.task}`
          // Nothing can run on an instance that's down.
          const status =
            problems[id] ??
            (instance.status === "Down" ? "Overdue" : "Succeeded")
          const runs = buildRuns(task, status, index)
          const lastRun = runs.find(({ result }) => result !== "Missed")!
          const lastSuccess = runs.find(({ result }) => result === "Succeeded")!
          return {
            id,
            instance: instance.name,
            version: instance.version,
            environment: instance.environment,
            application: instance.application,
            owner: instance.owner,
            task: task.task,
            command: task.command,
            schedule: task.when.label,
            status,
            message: messageFor(status, task.error),
            lastRun: lastRun.start,
            lastSuccess: lastSuccess.start,
            nextRun: add(task.when.latest, task.when.every),
            minutes: lastRun.minutes,
            runs,
          }
        })
    )
    .sort(
      (a, b) =>
        severity.indexOf(a.status) - severity.indexOf(b.status) ||
        a.instance.localeCompare(b.instance)
    )
}
