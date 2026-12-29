import type { InstanceStatus } from "@/mocks/inventory"

export const statusColors: Record<InstanceStatus, string> = {
  Healthy: "bg-muted-foreground/50",
  Degraded: "bg-warning",
  Down: "bg-destructive",
  Maintenance: "bg-muted-foreground/50",
  Inactive: "bg-muted-foreground/50",
}

// The lozenge for a status, in dialog headers.
export const statusBadges = {
  Healthy: "neutral-light",
  Degraded: "warning-light",
  Down: "destructive-light",
  Maintenance: "neutral-light",
  Inactive: "neutral-light",
} as const satisfies Record<InstanceStatus, string>
