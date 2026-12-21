import type { ReactNode } from "react"
import { Link } from "react-router-dom"

import { IconChip } from "@/components/icon-chip"
import type { Tone } from "@/lib/tones"
import { cn } from "@/lib/utils"
import { Card, CardContent } from "@/components/ui/card"
import type { LucideIcon } from "lucide-react"

// One headline value with a label above and, optionally, a line of detail
// below. With
// a path, the label links to the page it comes from. With onClick, the
// whole tile is a toggle button, such as for filtering a table below.
export function StatTile({
  label,
  value,
  detail,
  path,
  icon,
  tone,
  onClick,
  pressed,
  children,
}: {
  label: string
  value: ReactNode
  detail?: ReactNode
  path?: string
  icon?: LucideIcon
  tone?: Tone
  onClick?: () => void
  pressed?: boolean
  // Shown under the detail across the tile, such as a bar.
  children?: ReactNode
}) {
  return (
    <Card
      size="sm"
      className={cn(
        onClick && "relative hover:bg-muted/40",
        pressed && "ring-2 ring-primary"
      )}
    >
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 className="text-xs text-muted-foreground">
              {onClick ? (
                <button
                  type="button"
                  aria-pressed={pressed}
                  onClick={onClick}
                  className="cursor-pointer rounded-sm outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-ring"
                >
                  {label}
                </button>
              ) : path ? (
                <Link
                  to={path}
                  className="relative hover:text-foreground hover:underline pointer-coarse:after:absolute pointer-coarse:after:-inset-3"
                >
                  {label}
                </Link>
              ) : (
                label
              )}
            </h2>
            <p className="text-2xl font-semibold">{value}</p>
            {detail && (
              <div className="text-xs text-muted-foreground">{detail}</div>
            )}
          </div>
          {icon && <IconChip icon={icon} tone={tone} />}
        </div>
        {children}
      </CardContent>
    </Card>
  )
}
