import type { Tone } from "@/lib/tones"
import type { HealthState, SyncState } from "@/mocks/health"

export const healthColors: Record<HealthState, string> = {
  OK: "bg-success",
  Warning: "bg-warning",
  Critical: "bg-destructive",
}

// For a number that's past a limit, such as a drive's free space.
export const healthText: Record<HealthState, string> = {
  OK: "",
  Warning: "font-medium text-warning-foreground",
  Critical: "font-medium text-destructive-foreground",
}

export const healthBadges = {
  OK: "success-light",
  Warning: "warning-light",
  Critical: "destructive-light",
} as const

// The icon color for a state, on tiles and chips.
export const healthTones: Record<HealthState, Tone> = {
  OK: "success",
  Warning: "warning",
  Critical: "destructive",
}

// "OK" reads as "Healthy" in filters and dialogs.
export const healthLabel = (state: HealthState) =>
  state === "OK" ? "Healthy" : state

// The worst of several states.
export function worstState(states: HealthState[]): HealthState {
  return states.includes("Critical")
    ? "Critical"
    : states.includes("Warning")
      ? "Warning"
      : "OK"
}

export const syncColors: Record<SyncState, string> = {
  Synchronized: "bg-success",
  Synchronizing: "bg-info",
  Restoring: "bg-info",
  "Not synchronizing": "bg-destructive",
}

export const severityBadges = {
  High: "destructive-light",
  Medium: "warning-light",
  Low: "neutral-light",
} as const
