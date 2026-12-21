// Health problems someone has snoozed: known and accepted until a date,
// such as a Development server without encryption. Mockup only: lost on
// reload.
import { useSyncExternalStore } from "react"

import { logPlatformActivity } from "@/mocks/activity"
import type { HealthArea } from "@/mocks/health"
import type { Platform } from "@/mocks/platforms"

export type Snooze = {
  server: string
  area: HealthArea
  // The moment it ends: the start of the day after the one picked.
  until: Date
  reason: string
  // Entra object ID.
  byId: string
  at: Date
}

export const areaNames: Record<HealthArea, string> = {
  reachable: "Online",
  disk: "Disk",
  ha: "HA/DR",
  security: "Security",
  jobs: "Jobs",
  backups: "Backups",
}

const key = (server: string, area: HealthArea) => `${server}/${area}`

let snoozes: Record<string, Snooze> = {}
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function update(next: Record<string, Snooze>) {
  snoozes = next
  listeners.forEach((listener) => listener())
}

// Every snooze still in force; re-renders on a change.
export const useSnoozes = () => useSyncExternalStore(subscribe, () => snoozes)

export function snoozeOf(
  all: Record<string, Snooze>,
  server: string,
  area: HealthArea
) {
  const snooze = all[key(server, area)]
  return snooze && snooze.until > new Date() ? snooze : undefined
}

// The last day a snooze covers, such as "Dec 24".
export const lastDay = ({ until }: Pick<Snooze, "until">) =>
  new Date(until.getTime() - 1).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })

export function snooze(platform: Platform, entry: Omit<Snooze, "at">) {
  update({
    ...snoozes,
    [key(entry.server, entry.area)]: { ...entry, at: new Date() },
  })
  logPlatformActivity(platform, {
    personId: entry.byId,
    action: `Snoozed the ${areaNames[entry.area]} problem`,
    target: entry.server,
    detail: `Through ${lastDay(entry)}: ${entry.reason}`,
  })
}

export function unsnooze(
  platform: Platform,
  server: string,
  area: HealthArea,
  byId: string
) {
  const next = { ...snoozes }
  delete next[key(server, area)]
  update(next)
  logPlatformActivity(platform, {
    personId: byId,
    action: `Ended the ${areaNames[area]} snooze`,
    target: server,
    detail: "Back on the Action Required list",
  })
}
