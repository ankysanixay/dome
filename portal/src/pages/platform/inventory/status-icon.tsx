import {
  CircleCheckIcon,
  CircleMinusIcon,
  CircleXIcon,
  TriangleAlertIcon,
  WrenchIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import type { InstanceStatus } from "@/mocks/inventory"

// A server's status as a shape, like the health icons on the dashboard:
// only a problem gets color. Planned maintenance and inactive servers are
// gray, told apart by their shape.
const icons = {
  Healthy: { Icon: CircleCheckIcon, color: "text-muted-foreground" },
  Degraded: { Icon: TriangleAlertIcon, color: "text-warning-foreground" },
  Down: { Icon: CircleXIcon, color: "text-destructive" },
  Maintenance: { Icon: WrenchIcon, color: "text-muted-foreground" },
  Inactive: { Icon: CircleMinusIcon, color: "text-muted-foreground/60" },
} satisfies Record<InstanceStatus, unknown>

export function StatusIcon({ status }: { status: InstanceStatus }) {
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
