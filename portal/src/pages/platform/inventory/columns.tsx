import type { ColumnDef } from "@tanstack/react-table"

import {
  CellAreaLink,
  CellLink,
  EnvBadge,
  StatusDot,
} from "@/components/grid/cells"
import {
  gridColumn,
  selectColumn,
  statusColumn,
} from "@/components/grid/column"
import type { DataGridFeatures } from "@/components/reui/data-grid/data-grid"
import { serverPath } from "@/lib/navigation"
import { findServerHealth, instancesOn } from "@/mocks/estate"
import { healthRank } from "@/mocks/health"
import type { InventoryItem } from "@/mocks/inventory"
import type { Platform } from "@/mocks/platforms"
import { ActionsCell, type RowActions } from "@/pages/platform/inventory/cells"
import {
  healthColors,
  healthLabel,
  healthText,
} from "@/pages/platform/health/status"
import { statusColors } from "@/pages/platform/inventory/status"

type InventoryColumn = ColumnDef<DataGridFeatures, InventoryItem>

const column = gridColumn<InventoryItem>

export function inventoryColumns(
  platform: Platform,
  actions: RowActions
): InventoryColumn[] {
  const isSnowflake = platform === "Snowflake"
  const fixed = {
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
  }

  return [
    selectColumn<InventoryItem>(),
    {
      ...column("name", isSnowflake ? "Account" : "Server", 130, {
        cell: (item) => (
          <CellLink to={serverPath(platform, item.name)}>{item.name}</CellLink>
        ),
      }),
      enableHiding: false,
    },
    ...(platform === "SQL Server"
      ? [
          {
            ...column("name", "Instances", 95, {
              fullTitle: "SQL instances",
              cell: ({ name }) => instancesOn(platform, name).length || "—",
            }),
            id: "instances",
            accessorFn: ({ name }: InventoryItem) =>
              instancesOn(platform, name).length,
          },
        ]
      : []),
    ...(isSnowflake
      ? []
      : [
          column("instanceId", "EC2 ID", 165, {
            fullTitle: "EC2 instance ID",
          }),
        ]),
    statusColumn<InventoryItem>(statusColors),
    ...(platform === "SQL Server" ? healthColumns(platform) : []),
    column("environment", "Environment", 110, {
      cell: ({ environment }) => <EnvBadge environment={environment} />,
    }),
    column("application", "App", 130, { fullTitle: "Application" }),
    column("owner", "Owner", 125),
    column("criticality", "Crit", 75, { fullTitle: "Criticality" }),
    column("costCenter", "Cost Ctr", 95, { fullTitle: "Cost Center" }),
    column("compliance", "Compliance", 115, { fullTitle: "Compliance Scope" }),
    ...(isSnowflake ? [] : [column("version", "Version", 90)]),
    column("edition", "Edition", 90),
    column("region", "Region", 95, { fullTitle: "AWS Region" }),
    ...(isSnowflake
      ? []
      : [
          column("zone", "AZ", 100, { fullTitle: "Availability Zone" }),
          column("instanceType", "Type", 110, { fullTitle: "Instance Type" }),
          column("cores", "vCPUs", 85),
          column("memoryGb", "Mem (GB)", 105, { fullTitle: "Memory (GB)" }),
          column("os", "OS", 125, { fullTitle: "Operating System" }),
          column("hosting", "Hosting", 95),
          column("privateIp", "Private IP", 105),
          column("awsAccount", "AWS Acct", 120, { fullTitle: "AWS Account" }),
        ]),
    {
      id: "actions",
      header: "",
      cell: ({ row }) => <ActionsCell item={row.original} {...actions} />,
      size: 60,
      ...fixed,
    },
  ]
}

// The server's overall health, linking to its page. Only SQL Server has
// health checks so far.
function healthColumns(platform: Platform): InventoryColumn[] {
  const health = (name: string) => findServerHealth(platform, name)
  return [
    {
      ...column("name", "Health", 100, {
        cell: ({ name }) => {
          const server = health(name)
          if (!server) return "—"
          return (
            <CellAreaLink to={serverPath(platform, name)}>
              <StatusDot
                label={healthLabel(server.status)}
                color={healthColors[server.status]}
                decorative
              />
              <span className={healthText[server.status]}>
                {healthLabel(server.status)}
              </span>
            </CellAreaLink>
          )
        },
      }),
      id: "health",
      accessorFn: ({ name }) => healthRank(health(name)?.status ?? "OK"),
    },
  ]
}
