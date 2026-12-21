// Pieces shared by the pages for one server, SQL instance, availability
// group or database.
import type { ReactNode } from "react"
import { SearchXIcon } from "lucide-react"
import { Link } from "react-router-dom"

import { EmptyState } from "@/components/empty-state"
import { StatusDot } from "@/components/grid/cells"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/reui/badge"
import { cn } from "@/lib/utils"
import type { HealthState } from "@/mocks/health"
import type { Platform } from "@/mocks/platforms"
import {
  healthBadges,
  healthColors,
  healthLabel,
} from "@/pages/platform/health/status"
import { inventoryCrumb } from "@/pages/platform/inventory/object-labels"

// For a tab with a problem: a dot in the state's color.
export function HealthMarker({ state }: { state: HealthState }) {
  return state === "OK" ? null : (
    <StatusDot label={state} color={healthColors[state]} />
  )
}

export function HealthBadge({
  state,
  label = healthLabel(state),
}: {
  state: HealthState
  label?: string
}) {
  return (
    <Badge variant={healthBadges[state]} size="sm">
      {label}
    </Badge>
  )
}

// A link in body text, in the primary color.
export function TextLink({
  to,
  children,
  className,
}: {
  to: string
  children: ReactNode
  className?: string
}) {
  return (
    <Link
      to={to}
      className={cn(
        "font-medium text-primary underline-offset-4 hover:underline",
        className
      )}
    >
      {children}
    </Link>
  )
}

// Label and value pairs, where a value can be a link or a badge.
export function FactList({
  facts,
  className,
}: {
  facts: [label: string, value: ReactNode][]
  className?: string
}) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-3",
        className
      )}
    >
      {facts.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

// For an address that names something discovery doesn't know, such as a
// server that was renamed or a link from an old bookmark.
export function MissingPage({
  platform,
  kind,
  name,
}: {
  platform: Platform
  kind: string
  name: string
}) {
  const inventory = inventoryCrumb(platform)
  return (
    <>
      <PageHeader section={platform} crumbs={[inventory]} title={name} />
      <EmptyState icon={SearchXIcon} title={`No ${kind} called ${name}`}>
        It may have been renamed or removed.{" "}
        <TextLink to={inventory.to!}>Back to Inventory</TextLink>
      </EmptyState>
    </>
  )
}
