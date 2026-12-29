import type { LucideIcon } from "lucide-react"

import { toneChip } from "@/lib/tones"
import { cn } from "@/lib/utils"

// An icon on a gray square, to mark a tile, card or list item. Always gray:
// color is kept for problems, shown by status icons, not chips.
export function IconChip({
  icon: Icon,
  size = "md",
  className,
}: {
  icon: LucideIcon
  size?: "sm" | "md"
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        size === "md" ? "size-8 rounded-lg" : "size-6 rounded-md",
        toneChip.muted,
        className
      )}
    >
      <Icon className={size === "md" ? "size-4" : "size-3.5"} />
    </span>
  )
}
