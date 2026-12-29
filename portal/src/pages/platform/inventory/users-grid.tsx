import {
  KeyRoundIcon,
  UserIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"

import { gridColumn } from "@/components/grid/column"
import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { Badge } from "@/components/reui/badge"
import { staffAccounts, type DatabaseUser, type UserType } from "@/mocks/access"

// Warnings about a user, worst first.
function userFlags(user: DatabaseUser) {
  return [
    user.orphaned && { label: "Orphaned", variant: "destructive-light" },
    user.name === "guest" &&
      !user.disabled && { label: "Guest enabled", variant: "warning-light" },
    // db_owner should go to groups and the app, not to one person.
    staffAccounts.includes(user.name) &&
      user.roles.includes("db_owner") && {
        label: "Person with db_owner",
        variant: "warning-light",
      },
  ].filter(Boolean) as {
    label: string
    variant: "destructive-light" | "warning-light"
  }[]
}

const column = gridColumn<DatabaseUser>

const listCell = (items: string[]) =>
  items.length ? (
    <span className="truncate" title={items.join(", ")}>
      {items.join(", ")}
    </span>
  ) : (
    <span className="text-muted-foreground">—</span>
  )

// What kind of user it is, shown before its name.
const typeIcons: Record<UserType, LucideIcon> = {
  "Windows user": UserIcon,
  "Windows group": UsersIcon,
  "SQL user": KeyRoundIcon,
}

// The login it maps to, under the user's name.
function loginOf({ login, orphaned, name }: DatabaseUser) {
  if (orphaned)
    return <span className="text-destructive-foreground">No login</span>
  if (!login) return name === "guest" ? "Built in" : "No login"
  return login === name ? null : `Login ${login}`
}

const columns = [
  {
    ...column("name", "User", 250, {
      cell: (user) => {
        const Icon = typeIcons[user.type]
        const login = loginOf(user)
        return (
          <span className="flex min-w-0 items-center gap-2">
            <Icon
              role="img"
              aria-label={user.type}
              className="size-4 shrink-0 text-muted-foreground"
            >
              <title>{user.type}</title>
            </Icon>
            <span className="min-w-0">
              <span className="block truncate font-medium">{user.name}</span>
              {login && (
                <span className="block truncate text-muted-foreground">
                  {login}
                </span>
              )}
            </span>
          </span>
        )
      },
    }),
    enableHiding: false,
  },
  {
    ...column("name", "Warnings", 190, {
      fullTitle: "What needs a look",
      cell: (user) => {
        const flags = userFlags(user)
        return flags.length ? (
          <span className="flex gap-1">
            {flags.map(({ label, variant }) => (
              <Badge key={label} variant={variant} size="sm">
                {label}
              </Badge>
            ))}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )
      },
    }),
    id: "flags",
    accessorFn: (user: DatabaseUser) =>
      userFlags(user)
        .map(({ label }) => label)
        .join(", "),
  },
  {
    ...column("login", "Login", 200, {
      cell: ({ login, orphaned, name }) =>
        orphaned ? (
          <span className="text-destructive-foreground">No login</span>
        ) : login ? (
          login
        ) : (
          <span className="text-muted-foreground">
            {name === "guest" ? "Built in" : "—"}
          </span>
        ),
    }),
    accessorFn: ({ login }: DatabaseUser) => login ?? "",
  },
  column("type", "Type", 125),
  {
    ...column("roles", "Roles", 220, {
      cell: ({ roles }) => listCell(roles),
    }),
    accessorFn: ({ roles }: DatabaseUser) => roles.join(", "),
  },
  {
    ...column("permissions", "Other Permissions", 200, {
      fullTitle: "Permissions granted outside roles",
      cell: ({ permissions }) => listCell(permissions),
    }),
    accessorFn: ({ permissions }: DatabaseUser) => permissions.join(", "),
  },
]

const filters: GridFilter<DatabaseUser>[] = [
  { key: "type", title: "Type", value: ({ type }) => type },
  {
    key: "roles",
    title: "Role",
    value: ({ roles }) => roles.join(", ") || "None",
  },
  {
    key: "flags",
    title: "Warnings",
    value: (user) => (userFlags(user).length ? "Needs a look" : "None"),
  },
]

const phoneColumns = ["name", "roles", "flags"]

// Every user in a database, with the login each maps to and its roles.
export function UsersGrid({ users }: { users: DatabaseUser[] }) {
  const grid = useGrid({
    data: users,
    columns,
    getRowId: ({ name }) => name,
    filters,
    phoneColumns,
    // Login and Type show in the User column, as a second line and an
    // icon. Columns brings them back.
    hiddenColumns: ["login", "type"],
    pinStart: ["name"],
  })
  return <GridCard {...grid.cardProps} noun="users" autoWidth />
}
