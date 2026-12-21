import type { InstanceStatus } from "@/mocks/inventory"

export const statusColors: Record<InstanceStatus, string> = {
  Healthy: "bg-success",
  Degraded: "bg-warning",
  Down: "bg-destructive",
  Maintenance: "bg-maintenance",
  Inactive: "bg-muted-foreground/50",
}

// The lozenge for a status, in dialog headers.
export const statusBadges = {
  Healthy: "success-light",
  Degraded: "warning-light",
  Down: "destructive-light",
  Maintenance: "maintenance-light",
  Inactive: "neutral-light",
} as const satisfies Record<InstanceStatus, string>
