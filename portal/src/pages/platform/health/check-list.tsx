import type { ReactNode } from "react"
import { CircleCheckIcon, CircleXIcon } from "lucide-react"

export type CheckItem = {
  check: string
  passed: boolean
  detail: string
  // Shown beside a failed check, such as its severity.
  badge?: ReactNode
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
          {check.passed ? (
            <CircleCheckIcon
              aria-label="Passed"
              className="mt-px size-4 shrink-0 text-success"
            />
          ) : (
            <CircleXIcon
              aria-label="Failed"
              className="mt-px size-4 shrink-0 text-destructive"
            />
          )}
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
