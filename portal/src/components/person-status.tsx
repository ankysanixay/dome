import { Badge } from "@/components/reui/badge"
import { cn } from "@/lib/utils"
import { personStatus } from "@/mocks/team"

// Lozenges for what's going on with someone right now: on call, out, or a
// change of theirs today. Nothing when there's nothing to say.
export function PersonStatus({
  id,
  className,
}: {
  id: string
  className?: string
}) {
  const statuses = personStatus(id)
  if (!statuses.length) return null
  return (
    <span className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {statuses.map(({ label, variant }) => (
        <Badge key={label} variant={variant} size="sm">
          {label}
        </Badge>
      ))}
    </span>
  )
}
