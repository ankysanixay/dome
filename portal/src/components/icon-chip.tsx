import type { LucideIcon } from "lucide-react"

import { toneChip, type Tone } from "@/lib/tones"
import { cn } from "@/lib/utils"

// An icon on a tinted square, to mark a tile, card or list item.
export function IconChip({
  icon: Icon,
  tone = "indigo",
  size = "md",
  className,
}: {
  icon: LucideIcon
  tone?: Tone
  size?: "sm" | "md"
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        size === "md" ? "size-8 rounded-lg" : "size-6 rounded-md",
        toneChip[tone],
        className
      )}
    >
      <Icon className={size === "md" ? "size-4" : "size-3.5"} />
    </span>
  )
}
