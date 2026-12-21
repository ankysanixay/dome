import type { ReactNode } from "react"
import { Link } from "react-router-dom"

import { IconChip } from "@/components/icon-chip"
import type { Tone } from "@/lib/tones"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { ArrowRightIcon, type LucideIcon } from "lucide-react"

// A card that sums up another page, with a View all link to it at the top right.
export function SummaryCard({
  title,
  path,
  aside,
  description,
  icon,
  tone,
  className,
  children,
}: {
  title: string
  path?: string
  // A note under the title, such as a count.
  aside?: ReactNode
  description?: ReactNode
  icon?: LucideIcon
  tone?: Tone
  className?: string
  children: ReactNode
}) {
  return (
    <Card className={className}>
      <CardHeader className="flex items-start gap-3">
        {icon && <IconChip icon={icon} tone={tone} />}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <CardTitle className={cn(icon && "leading-8")}>{title}</CardTitle>
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
          {aside && (
            <div className="text-xs text-muted-foreground">{aside}</div>
          )}
        </div>
        {path && (
          <Link
            to={path}
            aria-label={`View all: ${title}`}
            className={cn(
              "relative flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline pointer-coarse:after:absolute pointer-coarse:after:-inset-3",
              icon && "h-8"
            )}
          >
            View all
            <ArrowRightIcon className="size-3.5" />
          </Link>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        {children}
      </CardContent>
    </Card>
  )
}

// A list of label and detail rows for a SummaryCard.
export function SummaryList({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col gap-3 text-sm">{children}</ul>
}

export function SummaryRow({
  label,
  detail,
}: {
  label: ReactNode
  detail: ReactNode
}) {
  return (
    <li className="flex items-center justify-between gap-4">
      <span className="min-w-0">{label}</span>
      {/* Long details wrap rather than push the card wider. */}
      <span className="max-w-[60%] text-right text-muted-foreground">
        {detail}
      </span>
    </li>
  )
}
