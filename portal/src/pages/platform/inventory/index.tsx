import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  CircleCheckIcon,
  GlobeIcon,
  PlusIcon,
  TriangleAlertIcon,
} from "lucide-react"

import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { PageHeader } from "@/components/page-header"
import { StatTile } from "@/components/stat-tile"
import { Button } from "@/components/ui/button"
import { plural } from "@/lib/format"
import { navPage, serverPath } from "@/lib/navigation"
import { findServerHealth } from "@/mocks/estate"
import type { Platform } from "@/mocks/platforms"
import {
  NONE,
  notDiscovered,
  saveItem,
  setInactive,
  useInventory,
  type InventoryItem,
} from "@/mocks/inventory"
import { healthLabel } from "@/pages/platform/health/status"
import { inventoryColumns } from "@/pages/platform/inventory/columns"
import {
  ItemDialog,
  type BusinessDetails,
} from "@/pages/platform/inventory/item-dialog"

// What the grid starts with: few enough to fit a desktop without scrolling
// sideways. Everything else is on the server's page and in the Columns menu.
const phoneColumns = ["name", "status", "actions"]
const hiddenColumns = [
  "instanceId",
  "region",
  "criticality",
  "costCenter",
  "compliance",
  "zone",
  "instanceType",
  "cores",
  "memoryGb",
  "os",
  "hosting",
  "privateIp",
  "awsAccount",
]

const filterOn = (
  key: keyof InventoryItem & string,
  title: string
): GridFilter<InventoryItem> => ({
  key,
  title,
  value: (item) => String(item[key]),
})

// Headline counts over the grid. They follow edits made on the page.
function InventoryTiles({
  items,
  platform,
  noun,
}: {
  items: InventoryItem[]
  platform: Platform
  noun: string
}) {
  const page = navPage(platform, "Inventory")
  const summary = useMemo(() => {
    const by = (status: InventoryItem["status"]) =>
      items.filter((item) => item.status === status).length
    const active = items.filter(({ status }) => status !== "Inactive")
    return {
      production: active.filter(
        ({ environment }) => environment === "Production"
      ).length,
      active: active.length,
      healthy: by("Healthy"),
      degraded: by("Degraded"),
      down: by("Down"),
      maintenance: by("Maintenance"),
      inactive: by("Inactive"),
      regions: new Set(
        active.map(({ region }) => region).filter((region) => region !== NONE)
      ).size,
      undiscovered: active.filter(({ lastDiscovered }) => !lastDiscovered)
        .length,
    }
  }, [items])
  const problems = summary.degraded + summary.down
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatTile
        label={`${noun[0].toUpperCase()}${noun.slice(1)}s`}
        icon={page.icon}
        tone={page.tone}
        value={summary.active.toLocaleString()}
        detail={`${summary.production} in production, ${summary.inactive} inactive`}
      />
      <StatTile
        label="Healthy"
        icon={CircleCheckIcon}
        tone="success"
        value={String(summary.healthy)}
        detail={`${Math.round((summary.healthy / Math.max(1, summary.active)) * 100)}% of active`}
      />
      <StatTile
        label="Need attention"
        icon={TriangleAlertIcon}
        tone={summary.down ? "destructive" : problems ? "warning" : "success"}
        value={String(problems)}
        detail={`${summary.down} down, ${summary.degraded} degraded, ${summary.maintenance} in maintenance`}
      />
      <StatTile
        label="AWS regions"
        icon={GlobeIcon}
        tone="sky"
        value={String(summary.regions)}
        detail={
          summary.undiscovered
            ? `${plural(summary.undiscovered, noun)} not discovered yet`
            : "All discovered"
        }
      />
    </div>
  )
}

function InventoryGrid({ platform }: { platform: Platform }) {
  const isSnowflake = platform === "Snowflake"
  const noun = isSnowflake ? "account" : "server"

  const navigate = useNavigate()
  // Mockup only: changes last until the page is reloaded.
  const items = useInventory(platform)
  // Adding when there's no item, editing when there is.
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<InventoryItem>()

  function openForm(item?: InventoryItem) {
    setEditing(item)
    setFormOpen(true)
  }

  const filters = useMemo(
    () => [
      filterOn("status", "Status"),
      ...(platform === "SQL Server"
        ? [
            {
              key: "health",
              title: "Health",
              value: ({ name }: InventoryItem) => {
                const server = findServerHealth(platform, name)
                return server ? healthLabel(server.status) : "Not checked"
              },
            },
          ]
        : []),
      filterOn("environment", "Environment"),
      isSnowflake
        ? filterOn("edition", "Edition")
        : filterOn("version", "Version"),
      filterOn("region", "AWS Region"),
    ],
    [isSnowflake, platform]
  )

  const columns = useMemo(
    () =>
      inventoryColumns(platform, {
        onEdit: openForm,
        onToggleInactive: ({ name, status }) =>
          setInactive(platform, name, status !== "Inactive"),
      }),
    // The handlers only set state.
    [platform]
  )

  const grid = useGrid({
    data: items,
    columns,
    getRowId: (item) => item.name,
    filters,
    phoneColumns,
    hiddenColumns,
    sorting: [{ id: "name", desc: false }],
    // The name and the row menu stay put when scrolling sideways.
    pinStart: ["select", "name"],
    pinEnd: ["actions"],
  })

  const save = (details: BusinessDetails) => {
    saveItem(
      platform,
      editing
        ? { ...editing, ...details }
        : { ...details, status: "Healthy", ...notDiscovered }
    )
    setFormOpen(false)
  }

  return (
    <>
      <InventoryTiles items={items} platform={platform} noun={noun} />
      <GridCard
        {...grid.cardProps}
        autoWidth
        noun={`${noun}s`}
        onRowClick={({ name }) => navigate(serverPath(platform, name))}
        actions={
          <Button size="sm" onClick={() => openForm()}>
            <PlusIcon />
            Add {noun}
          </Button>
        }
      />
      <ItemDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        item={editing}
        noun={noun}
        takenNames={items.map((item) => item.name)}
        onSave={save}
      />
    </>
  )
}

export default function InventoryPage({ platform }: { platform: Platform }) {
  return (
    <>
      <PageHeader section={platform} title="Inventory" />
      {/* The key starts fresh when switching platforms. */}
      <InventoryGrid key={platform} platform={platform} />
    </>
  )
}
