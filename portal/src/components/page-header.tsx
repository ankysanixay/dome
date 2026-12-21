import { Fragment, type ReactNode } from "react"
import { Link2Icon, StarIcon } from "lucide-react"
import { Link, useLocation } from "react-router-dom"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { navSections } from "@/lib/navigation"
import { toggleStarred, useStarred } from "@/lib/starred"
import { cn } from "@/lib/utils"

// Star and Share, on the right of the breadcrumbs.
function PageActions() {
  const { pathname } = useLocation()
  const starred = useStarred().includes(pathname)

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast.success("Link copied")
    } catch {
      toast.error("Couldn't copy the link")
    }
  }

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={starred ? "Unstar this page" : "Star this page"}
        aria-pressed={starred}
        title={starred ? "Starred" : "Star"}
        onClick={() => toggleStarred(pathname)}
      >
        <StarIcon className={cn(starred && "fill-chart-3 text-chart-3")} />
      </Button>
      <Button variant="outline" size="sm" onClick={share}>
        <Link2Icon />
        Share
      </Button>
    </div>
  )
}

export type Crumb = { label: string; to?: string }

// Breadcrumbs and page actions above a large title, with the page's own
// actions on the right.
export function PageHeader({
  section,
  title,
  crumbs = [],
  status,
  subtitle,
  children,
}: {
  section: string
  title: string
  // The pages between the section and this one, such as Inventory and the
  // server for a database.
  crumbs?: Crumb[]
  // A lozenge beside the title, as Confluence shows a page's status.
  status?: ReactNode
  // A line under the title, such as a DotList of facts.
  subtitle?: ReactNode
  // Actions shown on the right.
  children?: ReactNode
}) {
  // Platforms and Admin link back to their first page.
  const path = navSections.find((nav) => nav.title === section)?.path
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <nav aria-label="Breadcrumbs" className="min-w-0">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-muted-foreground">
            <li className="truncate">
              {path ? (
                <Link
                  to={path}
                  className="hover:text-foreground hover:underline"
                >
                  {section}
                </Link>
              ) : (
                section
              )}
            </li>
            {crumbs.map(({ label, to }) => (
              <Fragment key={label}>
                <li aria-hidden>/</li>
                <li className="truncate">
                  {to ? (
                    <Link
                      to={to}
                      className="hover:text-foreground hover:underline"
                    >
                      {label}
                    </Link>
                  ) : (
                    label
                  )}
                </li>
              </Fragment>
            ))}
            <li aria-hidden>/</li>
            <li aria-current="page" className="truncate">
              {title}
            </li>
          </ol>
        </nav>
        <PageActions />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="min-w-0 text-[1.75rem] leading-8 font-medium tracking-tight wrap-anywhere">
              {title}
            </h1>
            {status}
          </div>
          {subtitle && (
            <div className="text-sm text-muted-foreground">{subtitle}</div>
          )}
        </div>
        {children}
      </div>
    </div>
  )
}
