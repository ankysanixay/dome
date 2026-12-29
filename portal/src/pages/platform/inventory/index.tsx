import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { AppWindowIcon, GlobeIcon, LayersIcon, PlusIcon } from "lucide-react"

import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { PageHeader } from "@/components/page-header"
import { StatTile } from "@/components/stat-tile"
import { Button } from "@/components/ui/button"
import { plural } from "@/lib/format"
import { navPage, serverPath } from "@/lib/navigation"
import type { Platform } from "@/mocks/platforms"
import {
  NONE,
  notDiscovered,
  saveItem,
  setInactive,
  useInventory,
  type InventoryItem,
} from "@/mocks/inventory"
import { sqlLifecycle } from "@/mocks/health"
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

// SQL Server versions Microsoft no longer supports, as of page load.
const unsupportedSqlVersions = new Set(
  Object.entries(sqlLifecycle)
    .filter(([, { supportEnds }]) => supportEnds.getTime() < Date.now())
    .map(([version]) => version)
)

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
    const active = items.filter(({ status }) => status !== "Inactive")
    const known = (values: string[]) =>
      new Set(values.filter((value) => value !== NONE))
    const versions = active.map(({ version }) => version)
    const counts = versions.reduce<Record<string, number>>(
      (all, version) => ({ ...all, [version]: (all[version] ?? 0) + 1 }),
      {}
    )
    return {
      active: active.length,
      production: active.filter(
        ({ environment }) => environment === "Production"
      ).length,
      inactive: items.length - active.length,
      versions: known(versions).size,
      // The version most of the estate runs.
      common: Object.entries(counts)
        .filter(([version]) => version !== NONE)
        .sort((a, b) => b[1] - a[1])[0]?.[0],
      // Only SQL Server's support dates are known so far.
      unsupported:
        platform === "SQL Server"
          ? versions.filter((version) => unsupportedSqlVersions.has(version))
              .length
          : undefined,
      apps: known(active.map(({ application }) => application)).size,
      owners: known(active.map(({ owner }) => owner)).size,
      regions: known(active.map(({ region }) => region)).size,
      undiscovered: active.filter(({ lastDiscovered }) => !lastDiscovered)
        .length,
    }
  }, [items, platform])
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatTile
        label={`${noun[0].toUpperCase()}${noun.slice(1)}s`}
        icon={page.icon}
        value={summary.active.toLocaleString()}
        detail={`${summary.production} in production, ${summary.inactive} inactive`}
      />
      <StatTile
        label="Versions"
        icon={LayersIcon}
        value={String(summary.versions)}
        detail={
          summary.unsupported !== undefined
            ? `${plural(summary.unsupported, noun)} out of support`
            : summary.common && `Most run ${summary.common}`
        }
      />
      <StatTile
        label="Applications"
        icon={AppWindowIcon}
        value={String(summary.apps)}
        detail={`Owned by ${plural(summary.owners, "team")}`}
      />
      <StatTile
        label="AWS regions"
        icon={GlobeIcon}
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
      filterOn("environment", "Environment"),
      isSnowflake
        ? filterOn("edition", "Edition")
        : filterOn("version", "Version"),
      filterOn("application", "App"),
      filterOn("owner", "Owner"),
      filterOn("region", "AWS Region"),
    ],
    [isSnowflake]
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
      <PageHeader title="Inventory" />
      {/* The key starts fresh when switching platforms. */}
      <InventoryGrid key={platform} platform={platform} />
    </>
  )
}
