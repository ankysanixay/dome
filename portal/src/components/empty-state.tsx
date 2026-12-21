import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

import { IconChip } from "@/components/icon-chip"
import { Card, CardContent } from "@/components/ui/card"
import type { Tone } from "@/lib/tones"

// A card for a page with nothing to show yet: an icon, a line of text and
// an optional action.
export function EmptyState({
  icon,
  tone = "muted",
  title,
  children,
}: {
  icon: LucideIcon
  tone?: Tone
  title: string
  // A note or button under the title.
  children?: ReactNode
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
        <IconChip icon={icon} tone={tone} />
        <p className="font-semibold">{title}</p>
        {children && (
          <div className="text-sm text-muted-foreground">{children}</div>
        )}
      </CardContent>
    </Card>
  )
}
