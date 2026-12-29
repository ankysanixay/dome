import {
  ActivityIcon,
  CalendarClockIcon,
  ContactIcon,
  DatabaseIcon,
  FileBadgeIcon,
  FileCodeIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  MegaphoneIcon,
  PhoneCallIcon,
  ServerIcon,
  ShieldIcon,
  SettingsIcon,
  TreePalmIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"

export type NavPage = {
  title: string
  path: string
  icon: LucideIcon
  // Sidebar heading; pages without one go under the section's title.
  group?: string
}

export type NavSection = {
  title: string
  path: string
  // False for platforms DOME doesn't collect from yet.
  onboarded: boolean
  // A platform's accent, a CSS color shown as a small dot.
  color?: string
  // Shown on the section's tile at the top of the sidebar.
  icon: LucideIcon
  pages: NavPage[]
}

function platform(title: string, path: string, onboarded = false): NavSection {
  return {
    title,
    path,
    onboarded,
    color: `var(--platform${path.replace("/", "-")})`,
    icon: DatabaseIcon,
    // Dashboard first, then alphabetical; Activity under System.
    pages: [
      { title: "Dashboard", path, icon: LayoutDashboardIcon },
      {
        title: "Inventory",
        path: `${path}/inventory`,
        icon: ServerIcon,
      },
      {
        title: "Jobs",
        path: `${path}/jobs`,
        icon: ListChecksIcon,
      },
      {
        title: "Licensing",
        path: `${path}/licensing`,
        icon: FileBadgeIcon,
      },
      {
        title: "Scripts",
        path: `${path}/scripts`,
        icon: FileCodeIcon,
      },
      {
        title: "Activity",
        path: `${path}/activity`,
        icon: ActivityIcon,
        group: "System",
      },
    ],
  }
}

export const teamSection: NavSection = {
  title: "Team",
  path: "/",
  onboarded: true,
  icon: UsersIcon,
  pages: [
    {
      title: "Dashboard",
      path: "/",
      icon: LayoutDashboardIcon,
    },
    // Alphabetical, like the platform pages.
    {
      title: "Announcements",
      path: "/announcements",
      icon: MegaphoneIcon,
    },
    {
      title: "Contacts",
      path: "/contacts",
      icon: ContactIcon,
    },
    {
      title: "On-call",
      path: "/on-call",
      icon: PhoneCallIcon,
    },
    {
      title: "PTO calendar",
      path: "/pto-calendar",
      icon: TreePalmIcon,
    },
    {
      title: "Change calendar",
      path: "/change-calendar",
      icon: CalendarClockIcon,
    },
  ],
}

// Sections appear in the header; the active section's pages fill the sidebar.
export const navSections: NavSection[] = [
  teamSection,
  platform("SQL Server", "/sql-server", true),
  platform("Oracle", "/oracle"),
  platform("PostgreSQL", "/postgresql"),
  platform("Db2", "/db2"),
  platform("Snowflake", "/snowflake"),
  {
    title: "Admin",
    path: "/admin",
    onboarded: true,
    icon: ShieldIcon,
    pages: [
      { title: "API keys", path: "/admin", icon: KeyRoundIcon },
      { title: "Roles", path: "/admin/roles", icon: UsersIcon },
      {
        title: "Settings",
        path: "/admin/settings",
        icon: SettingsIcon,
      },
      {
        title: "Activity",
        path: "/admin/activity",
        icon: ActivityIcon,
        group: "System",
      },
    ],
  },
]

export function findSection(pathname: string): NavSection | undefined {
  const root = `/${pathname.split("/")[1]}`
  return navSections.find(
    // Team's pages sit at the top level, so they're matched by page.
    ({ path, pages }) =>
      path === root || pages.some((page) => page.path === pathname)
  )
}

// A tab to open on, such as "security", for the pages below.
const withTab = (path: string, tab?: string) =>
  tab ? `${path}?tab=${tab}` : path

// A server, SQL instance, availability group or database's own page. They
// sit under the platform's Inventory, which lists the servers.
function inventoryPath(platform: string) {
  const section = navSections.find(({ title }) => title === platform)!
  return `${section.path}/inventory`
}

// One announcement, with who has acknowledged it.
export const announcementPath = (id: string) => `/announcements/${id}`

// A person's profile, by their Entra object ID.
export const personPath = (id: string) => `/people/${id}`

export const serverPath = (platform: string, name: string, tab?: string) =>
  withTab(`${inventoryPath(platform)}/servers/${encodeURIComponent(name)}`, tab)

export const instancePath = (platform: string, id: string, tab?: string) =>
  withTab(`${inventoryPath(platform)}/instances/${encodeURIComponent(id)}`, tab)

export const availabilityGroupPath = (platform: string, name: string) =>
  `${inventoryPath(platform)}/ags/${encodeURIComponent(name)}`

export const databasePath = (
  platform: string,
  instance: string,
  name: string
) =>
  `${inventoryPath(platform)}/databases/${encodeURIComponent(instance)}/${encodeURIComponent(name)}`

// A job's latest run on one server, and adding a job to several servers.
// They sit under the platform's Jobs page.
function jobsPath(platform: string) {
  const section = navSections.find(({ title }) => title === platform)!
  return `${section.path}/jobs`
}

export const jobRunPath = (platform: string, instance: string, task: string) =>
  `${jobsPath(platform)}/runs/${encodeURIComponent(instance)}/${encodeURIComponent(task)}`

export const addJobPath = (platform: string, servers: string[]) =>
  `${jobsPath(platform)}/add?${new URLSearchParams({ servers: servers.join(",") })}`

// Opens a job's script on its platform's Scripts page.
export function scriptLink(platform: string, id: string) {
  const section = navSections.find(({ title }) => title === platform)!
  return `${section.path}/scripts?script=${id}`
}

// A page by its title, such as a platform's "Jobs", for the cards and
// tiles that sum it up and link to it.
export function navPage(section: string, title: string): NavPage {
  const page = navSections
    .find((nav) => nav.title === section)
    ?.pages.find((nav) => nav.title === title)
  if (!page) throw new Error(`No ${title} page in ${section}`)
  return page
}
