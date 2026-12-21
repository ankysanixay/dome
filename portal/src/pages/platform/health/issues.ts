// What counts as a problem to act on, per server and area, taking snoozes
// and planned maintenance into account.
import {
  healthRank,
  type HealthArea,
  type HealthState,
  type ServerHealth,
} from "@/mocks/health"
import { snoozeOf, type Snooze } from "@/mocks/snoozes"
import { worstState } from "@/pages/platform/health/status"

export const healthAreas: HealthArea[] = [
  "reachable",
  "disk",
  "ha",
  "security",
  "jobs",
  "backups",
]

export type HealthRow = ServerHealth & {
  // Each area's state, as its column shows it.
  states: Record<HealthArea, HealthState>
  // Each area's problem that's still to act on: security warnings, snoozed
  // problems and anything on a server under maintenance count as OK.
  open: Record<HealthArea, HealthState>
  snoozed: Partial<Record<HealthArea, Snooze>>
  // The worst open problem, which ranks the rows.
  action: HealthState
  // When the oldest open problem was first seen, and whether any is from
  // the last day.
  openSince: Date | null
  isNew: boolean
}

const DAY = 24 * 60 * 60 * 1000

export const statesOf = (
  server: ServerHealth
): Record<HealthArea, HealthState> => ({
  reachable: server.reachable ? "OK" : "Critical",
  disk: server.storage,
  ha: server.ha.state,
  security: server.security,
  jobs: server.jobState,
  backups: server.backups.state,
})

// Security warnings, such as a missing cumulative update, are worth
// knowing but not on the to-do list. Every other warning is.
export const counts = (area: HealthArea, state: HealthState) =>
  area === "security" ? state === "Critical" : state !== "OK"

export function toRows(
  servers: ServerHealth[],
  snoozes: Record<string, Snooze>
): HealthRow[] {
  return servers.map((server) => {
    const states = statesOf(server)
    const snoozed: HealthRow["snoozed"] = {}
    const open = {} as Record<HealthArea, HealthState>
    for (const area of healthAreas) {
      const snooze = snoozeOf(snoozes, server.name, area)
      if (snooze) snoozed[area] = snooze
      open[area] =
        counts(area, states[area]) && !snooze && !server.maintenance?.active
          ? states[area]
          : "OK"
    }
    const seen = healthAreas
      .filter((area) => open[area] !== "OK")
      .map((area) => server.firstSeen[area].getTime())
    return {
      ...server,
      states,
      open,
      snoozed,
      action: worstState(Object.values(open)),
      openSince: seen.length ? new Date(Math.min(...seen)) : null,
      isNew: seen.some((time) => Date.now() - time < DAY),
    }
  })
}

// Servers with a problem that's off the list for now: snoozed, or under
// maintenance.
export const isSetAside = (row: HealthRow) =>
  row.action === "OK" &&
  healthAreas.some((area) => counts(area, row.states[area]))

export const actionRank = (row: HealthRow) => healthRank(row.action)
