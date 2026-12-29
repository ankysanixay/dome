import type { ReactNode } from "react"
import { Link } from "react-router-dom"

import { Badge } from "@/components/reui/badge"
import { abbreviate } from "@/lib/abbreviate"
import { cn } from "@/lib/utils"

const environmentVariants = {
  Production: "env-prod",
  UAT: "env-uat",
  Development: "env-dev",
} as const

// Production, UAT or Development as a colored badge, so Prod stands out.
export function EnvBadge({ environment }: { environment: string }) {
  const variant =
    environmentVariants[environment as keyof typeof environmentVariants] ??
    "neutral-light"
  return (
    <Badge variant={variant} size="sm" title={environment}>
      {abbreviate(environment)}
    </Badge>
  )
}

export function StatusDot({
  label,
  color,
  decorative = false,
}: {
  label: string
  // A background class, such as bg-destructive.
  color: string
  // Set when the status is also written next to the dot.
  decorative?: boolean
}) {
  const description = decorative
    ? { "aria-hidden": true }
    : { role: "img", "aria-label": label, title: label }
  return (
    <span
      {...description}
      className={cn("block size-3 shrink-0 rounded-full", color)}
    />
  )
}

// A status written out with its dot, such as in a dialog's header.
export function StatusLabel({
  label,
  color,
  className,
}: {
  label: string
  color: string
  className?: string
}) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <StatusDot label={label} color={color} decorative />
      {label}
    </span>
  )
}

// A cell's value, such as a server's disk space, linking to the tab with
// the detail. It keeps the value's own colors and underlines on hover.
export function CellAreaLink({
  to,
  className,
  children,
}: {
  to: string
  className?: string
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      className={cn(
        "flex max-w-full min-w-0 items-center gap-2 rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
      onClick={(event) => event.stopPropagation()}
    >
      {children}
    </Link>
  )
}

// A cell's main value, linking to its page. The whole row opens the page
// when clicked; the link is for keyboards, screen readers and new tabs.
export function CellLink({ to, children }: { to: string; children: string }) {
  return (
    <Link
      to={to}
      className="block max-w-full truncate rounded-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      // The row would open it again.
      onClick={(event) => event.stopPropagation()}
    >
      {children}
    </Link>
  )
}
