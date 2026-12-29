import { useMemo } from "react"
import {
  KeyRoundIcon,
  UserIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"

import { StatusLabel } from "@/components/grid/cells"
import { gridColumn } from "@/components/grid/column"
import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { Badge } from "@/components/reui/badge"
import { formatTime, timeAgo } from "@/lib/dates"
import { cn } from "@/lib/utils"
import {
  isUnused,
  UNUSED_DAYS,
  type Login,
  type LoginType,
} from "@/mocks/access"
import { healthText } from "@/pages/platform/health/status"

// Warnings about a login, worst first.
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

// What kind of login it is, shown before its name.
const typeIcons: Record<LoginType, LucideIcon> = {
  "Windows user": UserIcon,
  "Windows group": UsersIcon,
  "SQL login": KeyRoundIcon,
}

const column = gridColumn<Login>

const columns = [
  {
    ...column("name", "Login", 230, {
      cell: ({ name, type, disabled }) => {
        const Icon = typeIcons[type]
        return (
          <span className="flex min-w-0 items-center gap-2">
            <Icon
              role="img"
              aria-label={type}
              className="size-4 shrink-0 text-muted-foreground"
            >
              <title>{type}</title>
            </Icon>
            <span className="truncate font-medium">{name}</span>
            {disabled && (
              <Badge variant="neutral-light" size="sm">
                Disabled
              </Badge>
            )}
          </span>
        )
      },
    }),
    enableHiding: false,
  },
  {
    ...column("name", "Warnings", 240, {
      fullTitle: "What needs a look",
      cell: (login) => {
        const flags = loginFlags(login)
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
    accessorFn: (login: Login) =>
      loginFlags(login)
        .map(({ label }) => label)
        .join(", "),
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
          color="bg-muted-foreground/50"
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
    title: "Warnings",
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
    // Room for it beside the summary card; Columns brings these back.
    // Type and Status show in the Login column, as an icon and a Disabled
    // lozenge.
    hiddenColumns: [
      "type",
      "disabled",
      "passwordPolicy",
      "databases",
      "created",
    ],
    pinStart: ["name"],
  })
  return <GridCard {...grid.cardProps} noun="logins" autoWidth />
}
