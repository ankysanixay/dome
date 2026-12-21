import { ExternalLinkIcon } from "lucide-react"

import { cn } from "@/lib/utils"

// A CHG number, linked to the change in ServiceNow when there's a link.
export function ChangeLink({
  number,
  link,
  className,
}: {
  number: string
  link?: string
  className?: string
}) {
  const classes = cn("font-medium tabular-nums", className)
  if (!link) return <span className={classes}>{number}</span>
  return (
    <a
      href={link}
      target="_blank"
      rel="noreferrer"
      className={cn(
        classes,
        "inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
      )}
    >
      {number}
      <ExternalLinkIcon aria-hidden className="size-3 shrink-0" />
      <span className="sr-only">(opens in ServiceNow)</span>
    </a>
  )
}
