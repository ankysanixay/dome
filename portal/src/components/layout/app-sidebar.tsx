import { Link, useLocation } from "react-router-dom"

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  findSection,
  teamSection,
  navSections,
  type NavPage,
} from "@/lib/navigation"
import { useStarred } from "@/lib/starred"

// The current section's pages, headed by its name on a colored tile, as a
// space is in Confluence.
export function AppSidebar() {
  const { pathname } = useLocation()
  const { setOpenMobile } = useSidebar()
  const closeMobile = () => setOpenMobile(false)
  const section = findSection(pathname) ?? teamSection
  const groups = new Map<string, NavPage[]>()
  // Starred pages from any section come first.
  const starred = useStarred()
    .map((path) =>
      navSections
        .flatMap(({ pages }) => pages)
        .find((page) => page.path === path)
    )
    .filter((page) => page !== undefined)
  if (starred.length > 0) groups.set("Starred", starred)
  for (const page of section.pages) {
    const group = page.group ?? "Pages"
    groups.set(group, [...(groups.get(group) ?? []), page])
  }
  const SectionIcon = section.icon

  return (
    <Sidebar
      collapsible="icon"
      className="top-(--header-height) h-[calc(100svh-var(--header-height))]!"
    >
      <SidebarHeader className="pt-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip={section.title}
              render={<Link to={section.path} onClick={closeMobile} />}
              className="font-semibold text-foreground hover:bg-muted hover:text-foreground group-data-[collapsible=icon]:p-0!"
            >
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-white [&_svg]:size-4!"
                style={{ backgroundColor: section.color ?? "var(--primary)" }}
              >
                <SectionIcon />
              </span>
              <span>{section.title}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {[...groups].map(([group, pages]) => (
          <SidebarGroup key={group}>
            <SidebarGroupLabel className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
              {group}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <nav aria-label={`${group} pages`}>
                <SidebarMenu className="gap-0.5">
                  {pages.map(({ title, path, icon: Icon }) => {
                    // A page's own sub-pages, such as a server under
                    // Inventory, keep it highlighted. A section's first page
                    // sits at the section's path, so it only matches itself.
                    const isActive =
                      pathname === path ||
                      (path !== section.path && pathname.startsWith(`${path}/`))
                    return (
                      <SidebarMenuItem key={path}>
                        <SidebarMenuButton
                          isActive={isActive}
                          tooltip={title}
                          className="rounded-md hover:bg-muted hover:text-foreground data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground data-active:hover:bg-sidebar-accent data-active:hover:text-sidebar-accent-foreground"
                          render={
                            <Link
                              to={path}
                              onClick={closeMobile}
                              aria-current={isActive ? "page" : undefined}
                            />
                          }
                        >
                          <Icon />
                          <span>{title}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </nav>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}
