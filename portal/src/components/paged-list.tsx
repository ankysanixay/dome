import { useState, type ReactNode } from "react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

// A list shown a page at a time, for the lists inside cards. The pager under
// it only appears when there's more than one page.
export function PagedList<T>({
  items,
  pageSize = 10,
  children,
}: {
  items: T[]
  pageSize?: number
  // Renders the current page's items.
  children: (page: T[]) => ReactNode
}) {
  const [page, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil(items.length / pageSize))
  // Stays in range when items are removed from the last page.
  const current = Math.min(page, pages - 1)
  const first = current * pageSize

  return (
    <>
      {children(items.slice(first, first + pageSize))}
      {pages > 1 && (
        <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
          <span className="me-1 tabular-nums">
            {first + 1}–{Math.min(first + pageSize, items.length)} of{" "}
            {items.length}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Previous page"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Next page"
            disabled={current === pages - 1}
            onClick={() => setPage(current + 1)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      )}
    </>
  )
}
