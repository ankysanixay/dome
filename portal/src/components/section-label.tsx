import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

// A small uppercase label over a group, in Confluence's style, such as the
// sidebar's "PAGES" or a card's "BIGGEST SAVINGS".
export function SectionLabel({
  children,
  as: Heading = "h3",
  id,
  className,
}: {
  children: ReactNode
  as?: "h2" | "h3" | "h4" | "p"
  id?: string
  className?: string
}) {
  return (
    <Heading
      id={id}
      className={cn(
        "text-[11px] font-bold tracking-wide text-muted-foreground uppercase",
        className
      )}
    >
      {children}
    </Heading>
  )
}
