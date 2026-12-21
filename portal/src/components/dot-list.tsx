import { Fragment, type ReactNode } from "react"

import { cn } from "@/lib/utils"

// Short facts on one line, separated by dots: "Full · Sun 12:00 AM · v2".
// Empty items are left out.
export function DotList({
  items,
  className,
}: {
  items: ReactNode[]
  className?: string
}) {
  const shown = items.filter(
    (item) =>
      item !== null && item !== undefined && item !== false && item !== ""
  )
  return (
    <div className={cn("flex flex-wrap items-center gap-x-2", className)}>
      {shown.map((item, index) => (
        <Fragment key={index}>
          {index > 0 && <span aria-hidden>·</span>}
          {typeof item === "string" ? <span>{item}</span> : item}
        </Fragment>
      ))}
    </div>
  )
}
