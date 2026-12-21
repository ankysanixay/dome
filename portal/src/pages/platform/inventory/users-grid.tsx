import { gridColumn } from "@/components/grid/column"
import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { Badge } from "@/components/reui/badge"
import { staffAccounts, type DatabaseUser } from "@/mocks/access"

// What needs a look about a user.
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

const columns = [
  {
    ...column("name", "User", 200, {
      cell: ({ name }) => <span className="font-medium">{name}</span>,
    }),
    enableHiding: false,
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
  {
    ...column("name", "Flags", 200, {
      fullTitle: "What needs a look",
      cell: (user) => (
        <span className="flex gap-1">
          {userFlags(user).map(({ label, variant }) => (
            <Badge key={label} variant={variant} size="sm">
              {label}
            </Badge>
          ))}
        </span>
      ),
    }),
    id: "flags",
    accessorFn: (user: DatabaseUser) =>
      userFlags(user)
        .map(({ label }) => label)
        .join(", "),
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
    title: "Flags",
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
    pinStart: ["name"],
  })
  return <GridCard {...grid.cardProps} noun="users" />
}
