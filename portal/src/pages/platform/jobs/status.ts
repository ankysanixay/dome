import type { JobRun, JobStatus } from "@/mocks/jobs"

export const jobColors: Record<JobStatus | JobRun["result"], string> = {
  Succeeded: "bg-muted-foreground/50",
  Overdue: "bg-warning",
  // Didn't run at all: set apart from a late run.
  Missed: "bg-orange-500",
  Failed: "bg-destructive",
  Running: "bg-muted-foreground/50",
}

// The lozenge for a job's status, in dialog headers.
export const jobBadges = {
  Succeeded: "neutral-light",
  Overdue: "warning-light",
  Failed: "destructive-light",
  Running: "neutral-light",
} as const satisfies Record<JobStatus, string>
