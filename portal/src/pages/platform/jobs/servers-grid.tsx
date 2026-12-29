import { useMemo } from "react"
import { PlusIcon } from "lucide-react"
import { useNavigate } from "react-router-dom"

import { CellLink, EnvBadge } from "@/components/grid/cells"
import { gridColumn, selectColumn } from "@/components/grid/column"
import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { Button } from "@/components/ui/button"
import { addJobPath, instancePath } from "@/lib/navigation"
import type { Platform } from "@/mocks/platforms"
import { inventory, type InventoryItem } from "@/mocks/inventory"
import { useServerJobs } from "@/mocks/job-assignments"
import { StatusIcon } from "@/pages/platform/inventory/status-icon"

type ServerRow = {
  id: string
  instance: string
  status: InventoryItem["status"]
  environment: string
  version: string
  application: string
  owner: string
  criticality: string
  costCenter: string
  jobs: number
}

const phoneColumns = ["select", "instance", "status", "jobs"]
const hiddenColumns = ["costCenter"]

function serverColumns(platform: Platform) {
  const isSnowflake = platform === "Snowflake"
  const column = gridColumn<ServerRow>
  return [
    selectColumn<ServerRow>(),
    {
      ...column("instance", isSnowflake ? "Account" : "Instance", 130, {
        cell: ({ instance }) => (
          <CellLink to={instancePath(platform, instance, "jobs")}>
            {instance}
          </CellLink>
        ),
      }),
      enableHiding: false,
    },
    column("status", "Status", 85, {
      centered: true,
      cell: ({ status }) => <StatusIcon status={status} />,
    }),
    column("environment", "Environment", 110, {
      centered: true,
      cell: ({ environment }) => <EnvBadge environment={environment} />,
    }),
    ...(isSnowflake
      ? []
      : [column("version", "Version", 90, { centered: true })]),
    column("application", "App", 140, {
      centered: true,
      fullTitle: "Application",
    }),
    column("owner", "Owner", 135, { centered: true }),
    column("criticality", "Crit", 75, {
      centered: true,
      fullTitle: "Criticality",
    }),
    column("costCenter", "Cost Ctr", 95, {
      centered: true,
      fullTitle: "Cost Center",
    }),
    column("jobs", "Jobs", 75, { centered: true }),
  ]
}

function serverFilters(isSnowflake: boolean): GridFilter<ServerRow>[] {
  return [
    { key: "environment", title: "Environment", value: (s) => s.environment },
    ...(isSnowflake
      ? []
      : [
          {
            key: "version",
            title: "Version",
            value: (s: ServerRow) => s.version,
          },
        ]),
    { key: "criticality", title: "Criticality", value: (s) => s.criticality },
  ]
}

// Every server on a platform with its business details. Clicking one opens
// its instance's Jobs tab.
export function ServersGrid({
  platform,
  onOpenServer,
}: {
  platform: Platform
  onOpenServer: (name: string) => void
}) {
  const isSnowflake = platform === "Snowflake"
  const allJobs = useServerJobs(platform)
  const navigate = useNavigate()

  const servers = useMemo(() => {
    const counts = new Map<string, number>()
    for (const { server } of allJobs) {
      counts.set(server, (counts.get(server) ?? 0) + 1)
    }
    return inventory[platform].map((item): ServerRow => ({
      id: item.name,
      instance: item.name,
      status: item.status,
      environment: item.environment,
      version: item.version,
      application: item.application,
      owner: item.owner,
      criticality: item.criticality,
      costCenter: item.costCenter,
      jobs: counts.get(item.name) ?? 0,
    }))
  }, [platform, allJobs])

  const columns = useMemo(() => serverColumns(platform), [platform])
  const filters = useMemo(() => serverFilters(isSnowflake), [isSnowflake])
  const grid = useGrid({
    data: servers,
    columns,
    getRowId: (server) => server.id,
    filters,
    phoneColumns,
    hiddenColumns,
    pinStart: ["select", "instance"],
  })
  const selected = inventory[platform].filter(({ name }) =>
    grid.selectedRows.some(({ id }) => id === name)
  )

  return (
    <>
      <GridCard
        {...grid.cardProps}
        onRowClick={(server) => onOpenServer(server.instance)}
        noun={isSnowflake ? "accounts" : "servers"}
        autoWidth
        actions={
          <Button
            size="sm"
            disabled={!selected.length}
            onClick={() =>
              navigate(
                addJobPath(
                  platform,
                  selected.map(({ name }) => name)
                )
              )
            }
          >
            <PlusIcon />
            Add job{selected.length ? ` (${selected.length})` : ""}
          </Button>
        }
      />
    </>
  )
}
