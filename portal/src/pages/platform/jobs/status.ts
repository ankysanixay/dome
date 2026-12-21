import type { JobRun, JobStatus } from "@/mocks/jobs"

export const jobColors: Record<JobStatus | JobRun["result"], string> = {
  Succeeded: "bg-success",
  Overdue: "bg-warning",
  // Didn't run at all: set apart from a late run.
  Missed: "bg-orange-500",
  Failed: "bg-destructive",
  Running: "bg-info",
}

// The lozenge for a job's status, in dialog headers.
export const jobBadges = {
  Succeeded: "success-light",
  Overdue: "warning-light",
  Failed: "destructive-light",
  Running: "info-light",
} as const satisfies Record<JobStatus, string>
