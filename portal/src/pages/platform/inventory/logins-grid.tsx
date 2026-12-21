import { useMemo } from "react"

import { StatusLabel } from "@/components/grid/cells"
import { gridColumn } from "@/components/grid/column"
import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { Badge } from "@/components/reui/badge"
import { formatTime, timeAgo } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { isUnused, UNUSED_DAYS, type Login } from "@/mocks/access"
import { healthText } from "@/pages/platform/health/status"

// What needs a look about a login, worst first.
function loginFlags(login: Login) {
  return [
    login.name === "sa" &&
      !login.disabled && { label: "sa enabled", variant: "destructive-light" },
    login.passwordPolicy === false && {
      label: "No password policy",
      variant: "warning-light",
    },
    isUnused(login) && {
      label: `Unused ${UNUSED_DAYS}+ days`,
      variant: "warning-light",
    },
  ].filter(Boolean) as {
    label: string
    variant: "destructive-light" | "warning-light"
  }[]
}

const column = gridColumn<Login>

const columns = [
  {
    ...column("name", "Login", 230, {
      cell: ({ name }) => <span className="font-medium">{name}</span>,
    }),
    enableHiding: false,
  },
  column("type", "Type", 125),
  {
    ...column("serverRoles", "Server Roles", 130, {
      cell: ({ serverRoles }) =>
        serverRoles.length ? (
          <span className="flex gap-1">
            {serverRoles.map((role) => (
              <Badge
                key={role}
                variant={
                  role === "sysadmin" ? "primary-light" : "neutral-light"
                }
                size="sm"
              >
                {role}
              </Badge>
            ))}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    }),
    accessorFn: ({ serverRoles }: Login) => serverRoles.join(", "),
  },
  {
    ...column("disabled", "Status", 95, {
      cell: ({ disabled }) => (
        <StatusLabel
          label={disabled ? "Disabled" : "Enabled"}
          color={disabled ? "bg-muted-foreground/50" : "bg-success"}
        />
      ),
    }),
    accessorFn: ({ disabled }: Login) => (disabled ? "Disabled" : "Enabled"),
  },
  {
    ...column("passwordPolicy", "Password Policy", 130, {
      fullTitle: "Password policy (SQL logins)",
      cell: ({ passwordPolicy }) =>
        passwordPolicy === null ? (
          <span className="text-muted-foreground">From AD</span>
        ) : (
          <span className={cn(!passwordPolicy && healthText.Warning)}>
            {passwordPolicy ? "On" : "Off"}
          </span>
        ),
    }),
    accessorFn: ({ passwordPolicy }: Login) =>
      passwordPolicy === null ? "From AD" : passwordPolicy ? "On" : "Off",
  },
  {
    ...column("lastLogin", "Last Login", 115, {
      cell: (login) =>
        login.lastLogin ? (
          <span
            title={formatTime(login.lastLogin)}
            className={cn(isUnused(login) && healthText.Warning)}
          >
            {timeAgo(login.lastLogin)}
          </span>
        ) : (
          <span
            className={cn(
              isUnused(login) ? healthText.Warning : "text-muted-foreground"
            )}
          >
            Never
          </span>
        ),
    }),
    // Never sorts as the oldest.
    accessorFn: ({ lastLogin }: Login) => lastLogin?.getTime() ?? 0,
  },
  column("databases", "Databases", 100, { fullTitle: "Databases mapped" }),
  {
    ...column("created", "Created", 110, {
      cell: ({ created }) => (
        <span title={formatTime(created)}>{timeAgo(created)}</span>
      ),
    }),
    accessorFn: ({ created }: Login) => created.getTime(),
  },
  {
    ...column("name", "Flags", 260, {
      fullTitle: "What needs a look",
      cell: (login) => (
        <span className="flex gap-1">
          {loginFlags(login).map(({ label, variant }) => (
            <Badge key={label} variant={variant} size="sm">
              {label}
            </Badge>
          ))}
        </span>
      ),
    }),
    id: "flags",
    accessorFn: (login: Login) =>
      loginFlags(login)
        .map(({ label }) => label)
        .join(", "),
  },
]

const filters: GridFilter<Login>[] = [
  { key: "type", title: "Type", value: ({ type }) => type },
  {
    key: "serverRoles",
    title: "Server Role",
    value: ({ serverRoles }) => serverRoles.join(", ") || "None",
  },
  {
    key: "status",
    title: "Status",
    value: ({ disabled }) => (disabled ? "Disabled" : "Enabled"),
  },
  {
    key: "flags",
    title: "Flags",
    value: (login) => (loginFlags(login).length ? "Needs a look" : "None"),
  },
]

const phoneColumns = ["name", "lastLogin", "flags"]

// Every login on an instance, sysadmins first. AD groups are shown as
// groups, not expanded into their members.
export function LoginsGrid({ logins }: { logins: Login[] }) {
  const data = useMemo(
    () =>
      [...logins].sort(
        (a, b) =>
          Number(b.serverRoles.includes("sysadmin")) -
            Number(a.serverRoles.includes("sysadmin")) ||
          a.name.localeCompare(b.name)
      ),
    [logins]
  )
  const grid = useGrid({
    data,
    columns,
    getRowId: ({ name }) => name,
    filters,
    phoneColumns,
    hiddenColumns: ["created"],
    pinStart: ["name"],
  })
  return <GridCard {...grid.cardProps} noun="logins" />
}
