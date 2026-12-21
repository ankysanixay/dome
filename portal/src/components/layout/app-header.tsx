import { ChevronDownIcon, DatabaseIcon } from "lucide-react"
import { Link, useLocation } from "react-router-dom"

import { GlobalSearch } from "@/components/layout/global-search"
import { ProfileMenu } from "@/components/layout/profile-menu"
import { Badge } from "@/components/reui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { findSection, navSections, type NavSection } from "@/lib/navigation"
import { cn } from "@/lib/utils"

// The section's icon in a light tint of its color: the platform's own, or
// the primary blue for Team and Admin, as in the sidebar.
function SectionIcon({
  section,
  className,
}: {
  section?: NavSection
  className?: string
}) {
  if (!section) return null
  const color = section.color ?? "var(--primary)"
  const Icon = section.icon
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-md",
        className
      )}
      style={{
        color,
        backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)`,
      }}
    >
      <Icon className="size-3.5" />
    </span>
  )
}

// The bar across the top: the product, then its sections, as Atlassian's
// products lay out their top navigation.
export function AppHeader() {
  const { pathname } = useLocation()
  const current = findSection(pathname)

  return (
    // Three columns, so the section links sit in the middle of the bar
    // whenever the sides leave room, and move aside rather than overlap.
    <header className="group/header sticky top-0 z-50 flex h-(--header-height) w-full shrink-0 items-center gap-2 border-b bg-background px-3 lg:grid lg:grid-cols-[1fr_auto_1fr]">
      <div className="flex items-center gap-2">
        <SidebarTrigger className="text-secondary-foreground" />

        <Link
          to="/"
          className="flex items-center gap-2 rounded-md px-1.5 py-1 text-lg font-semibold text-foreground hover:bg-muted"
        >
          <span
            aria-hidden
            className="flex size-6 items-center justify-center rounded-lg bg-primary text-primary-foreground"
          >
            <DatabaseIcon className="size-3.5" />
          </span>
          <span className="max-sm:sr-only">DOME</span>
        </Link>
      </div>

      <nav
        aria-label="Sections"
        className="hidden h-full items-stretch gap-1 lg:flex"
      >
        {navSections.map((section) => {
          const active = section === current
          return (
            <Link
              key={section.path}
              to={section.path}
              aria-current={active ? "true" : undefined}
              className={cn(
                "relative flex items-center gap-2 px-2 text-sm font-medium whitespace-nowrap text-secondary-foreground transition-colors",
                "before:absolute before:inset-x-0 before:inset-y-2.5 before:-z-10 before:rounded-md hover:text-foreground hover:before:bg-muted",
                "after:absolute after:inset-x-1 after:bottom-0 after:h-[3px] after:rounded-t-sm",
                active && "text-primary after:bg-primary hover:text-primary"
              )}
            >
              {/* Room for the icons from 1280px; text alone below. */}
              <SectionIcon section={section} className="max-xl:hidden" />
              {section.title}
            </Link>
          )
        })}
      </nav>

      <div className="ml-2 lg:hidden max-sm:group-has-[[role=combobox]:focus]/header:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
            <SectionIcon section={current} />
            {current?.title ?? "Go to"}
            <ChevronDownIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {navSections.map((section) => (
              <DropdownMenuItem
                key={section.path}
                render={<Link to={section.path} />}
              >
                <SectionIcon section={section} />
                {section.title}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="ml-auto flex items-center justify-end gap-2">
        {/* Remove once pages stop using src/mocks. */}
        <Badge variant="neutral-light" size="sm" className="max-2xl:hidden">
          Sample data
        </Badge>
        <GlobalSearch />
        <ProfileMenu />
      </div>
    </header>
  )
}
