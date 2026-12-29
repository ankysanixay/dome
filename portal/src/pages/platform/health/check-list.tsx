import type { ReactNode } from "react"
import { CircleCheckIcon, CircleXIcon } from "lucide-react"

import { cn } from "@/lib/utils"

export type CheckItem = {
  check: string
  passed: boolean
  detail: string
  // Shown beside a failed check, such as its severity.
  badge?: ReactNode
}

// A gray tick for a passed check, a red cross for a failed one.
export function CheckIcon({
  passed,
  className,
}: {
  passed: boolean
  className?: string
}) {
  const Icon = passed ? CircleCheckIcon : CircleXIcon
  return (
    <Icon
      role="img"
      aria-label={passed ? "Passed" : "Failed"}
      className={cn(
        "size-4 shrink-0",
        passed ? "text-muted-foreground" : "text-destructive",
        className
      )}
    />
  )
}

// Pass or fail checks with a line of detail each, failed ones first.
export function CheckList({ checks }: { checks: CheckItem[] }) {
  const sorted = [...checks].sort((a, b) => Number(a.passed) - Number(b.passed))
  return (
    <ul className="divide-y text-xs">
      {sorted.map((check) => (
        <li
          key={check.check}
          className="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0"
        >
          <CheckIcon passed={check.passed} className="mt-px" />
          <div className="min-w-0 flex-1">
            <div className="font-medium">{check.check}</div>
            <div className="text-muted-foreground">{check.detail}</div>
          </div>
          {!check.passed && check.badge}
        </li>
      ))}
    </ul>
  )
}
