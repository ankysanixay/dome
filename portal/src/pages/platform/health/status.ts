import type { Tone } from "@/lib/tones"
import type { HealthState, SyncState } from "@/mocks/health"

export const healthColors: Record<HealthState, string> = {
  OK: "bg-muted-foreground/50",
  Warning: "bg-warning",
  Critical: "bg-destructive",
}

// For a number that's past a limit, such as a drive's free space.
export const healthText: Record<HealthState, string> = {
  OK: "",
  Warning: "text-warning-foreground",
  Critical: "text-destructive-foreground",
}

export const healthBadges = {
  OK: "neutral-light",
  Warning: "warning-light",
  Critical: "destructive-light",
} as const

// The color for a state on a bar, such as a drive's; fine bars are soft.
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
  Synchronized: "bg-muted-foreground/50",
  Synchronizing: "bg-muted-foreground/50",
  Restoring: "bg-muted-foreground/50",
  "Not synchronizing": "bg-destructive",
}

export const severityBadges = {
  High: "destructive-light",
  Medium: "warning-light",
  Low: "neutral-light",
} as const
