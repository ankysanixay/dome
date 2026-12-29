import type { ColumnDef } from "@tanstack/react-table"

import { CellLink, EnvBadge } from "@/components/grid/cells"
import { gridColumn, selectColumn } from "@/components/grid/column"
import type { DataGridFeatures } from "@/components/reui/data-grid/data-grid"
import { serverPath } from "@/lib/navigation"
import { instancesOn } from "@/mocks/estate"
import type { InventoryItem } from "@/mocks/inventory"
import type { Platform } from "@/mocks/platforms"
import { ActionsCell, type RowActions } from "@/pages/platform/inventory/cells"
import { StatusIcon } from "@/pages/platform/inventory/status-icon"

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
      ...column("name", isSnowflake ? "Account" : "Server", 150, {
        // SQL Server shows how many instances the server runs, as
        // "SQLPRD-001 (2)".
        cell: (item) => {
          const instances =
            platform === "SQL Server" && instancesOn(platform, item.name).length
          return (
            <span className="flex min-w-0 items-center gap-1">
              <CellLink to={serverPath(platform, item.name)}>
                {item.name}
              </CellLink>
              {instances ? (
                <span
                  className="shrink-0 text-muted-foreground"
                  title={`${instances} SQL ${instances === 1 ? "instance" : "instances"}`}
                >
                  ({instances})
                </span>
              ) : null}
            </span>
          )
        },
      }),
      enableHiding: false,
    },
    ...(isSnowflake
      ? []
      : [
          column("instanceId", "EC2 ID", 165, {
            centered: true,
            fullTitle: "EC2 instance ID",
          }),
        ]),
    column("status", "Status", 85, {
      centered: true,
      cell: ({ status }) => <StatusIcon status={status} />,
    }),
    column("environment", "Environment", 110, {
      centered: true,
      cell: ({ environment }) => <EnvBadge environment={environment} />,
    }),
    column("application", "App", 130, {
      centered: true,
      fullTitle: "Application",
    }),
    column("owner", "Owner", 125, { centered: true }),
    column("criticality", "Crit", 75, {
      centered: true,
      fullTitle: "Criticality",
    }),
    column("costCenter", "Cost Ctr", 95, {
      centered: true,
      fullTitle: "Cost Center",
    }),
    column("compliance", "Compliance", 115, {
      centered: true,
      fullTitle: "Compliance Scope",
    }),
    ...(isSnowflake
      ? []
      : [column("version", "Version", 90, { centered: true })]),
    column("edition", "Edition", 90, { centered: true }),
    column("region", "Region", 95, {
      centered: true,
      fullTitle: "AWS Region",
    }),
    ...(isSnowflake
      ? []
      : [
          column("zone", "AZ", 100, {
            centered: true,
            fullTitle: "Availability Zone",
          }),
          column("instanceType", "Type", 110, {
            centered: true,
            fullTitle: "Instance Type",
          }),
          column("cores", "vCPUs", 85, { centered: true }),
          column("memoryGb", "Mem (GB)", 105, {
            centered: true,
            fullTitle: "Memory (GB)",
          }),
          column("os", "OS", 125, {
            centered: true,
            fullTitle: "Operating System",
          }),
          column("hosting", "Hosting", 95, { centered: true }),
          column("privateIp", "Private IP", 105, { centered: true }),
          column("awsAccount", "AWS Acct", 120, {
            centered: true,
            fullTitle: "AWS Account",
          }),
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
