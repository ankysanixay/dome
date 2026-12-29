import {
  CircleCheckIcon,
  CircleXIcon,
  ClockAlertIcon,
  LoaderCircleIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import type { JobStatus } from "@/mocks/jobs"

// A job's latest result as a shape, like the health icons on the dashboard:
// only a failed or overdue job gets color.
const icons = {
  Succeeded: { Icon: CircleCheckIcon, color: "text-muted-foreground" },
  Running: { Icon: LoaderCircleIcon, color: "text-muted-foreground" },
  Overdue: { Icon: ClockAlertIcon, color: "text-warning-foreground" },
  Failed: { Icon: CircleXIcon, color: "text-destructive" },
} satisfies Record<JobStatus, unknown>

export function JobStatusIcon({ status }: { status: JobStatus }) {
  const { Icon, color } = icons[status]
  return (
    <Icon
      role="img"
      aria-label={status}
      className={cn("size-4 shrink-0", color)}
    >
      <title>{status}</title>
    </Icon>
  )
}
