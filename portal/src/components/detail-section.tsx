import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

// A bordered group of details, such as on a server's page, with an optional
// heading and a button or note on the right.
export function DetailSection({
  title,
  description,
  aside,
  muted = false,
  className,
  children,
  ...props
}: {
  title?: string
  // A line under the title.
  description?: ReactNode
  aside?: ReactNode
  // A grey background, for data people can't edit.
  muted?: boolean
  className?: string
  children: ReactNode
  "aria-label"?: string
}) {
  return (
    <section
      {...props}
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-card p-3",
        muted && "bg-muted/50",
        className
      )}
    >
      {(title || aside) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title && <h3 className="min-w-0 font-semibold">{title}</h3>}
          {aside}
        </div>
      )}
      {description && (
        <div className="-mt-2 text-xs text-muted-foreground">{description}</div>
      )}
      {children}
    </section>
  )
}
