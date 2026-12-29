import { CircleCheckIcon, CircleXIcon, TriangleAlertIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import type { HealthState } from "@/mocks/health"
import { healthLabel } from "@/pages/platform/health/status"

// A health state as a shape, so the table stays quiet when things are fine:
// a gray circled tick when healthy, a yellow triangle for a warning and a red cross
// when critical. The shape carries the meaning; color only backs it up.
const icons = {
  OK: { Icon: CircleCheckIcon, color: "text-muted-foreground" },
  Warning: { Icon: TriangleAlertIcon, color: "text-warning-foreground" },
  Critical: { Icon: CircleXIcon, color: "text-destructive" },
}

export function HealthIcon({
  state,
  label = healthLabel(state),
}: {
  state: HealthState
  // What a screen reader and the hover title say.
  label?: string
}) {
  const { Icon, color } = icons[state]
  return (
    <Icon
      role="img"
      aria-label={label}
      className={cn("size-4 shrink-0", color)}
    >
      <title>{label}</title>
    </Icon>
  )
}
