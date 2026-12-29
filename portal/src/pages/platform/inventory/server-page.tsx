import { useState } from "react"
import {
  BriefcaseBusinessIcon,
  DatabaseIcon,
  HeartPulseIcon,
  PencilIcon,
  RadarIcon,
} from "lucide-react"
import { useParams } from "react-router-dom"

import { DetailList, type Detail } from "@/components/detail-list"
import { DotList } from "@/components/dot-list"
import { PageHeader } from "@/components/page-header"
import { PageTabs, type PageTab } from "@/components/page-tabs"
import { Badge } from "@/components/reui/badge"
import { SectionLabel } from "@/components/section-label"
import { SimpleTable } from "@/components/simple-table"
import { SummaryCard } from "@/components/summary-card"
import { Button } from "@/components/ui/button"
import { formatTime } from "@/lib/dates"
import { plural } from "@/lib/format"
import { instancePath, serverPath } from "@/lib/navigation"
import { findServerHealth, instancesOn, type SqlInstance } from "@/mocks/estate"
import type { HealthState, ServerHealth } from "@/mocks/health"
import {
  NONE,
  saveItem,
  setInactive,
  useInventory,
  type InventoryItem,
} from "@/mocks/inventory"
import { licenseSummary } from "@/mocks/licensing"
import type { Platform } from "@/mocks/platforms"
import { DrivesSection, FilesSection } from "@/pages/platform/health/sections"
import { SizingTab } from "@/pages/platform/health/sizing-tab"
import { ItemDialog } from "@/pages/platform/inventory/item-dialog"
import { inventoryCrumb } from "@/pages/platform/inventory/object-labels"
import {
  HealthMarker,
  MissingPage,
  TextLink,
} from "@/pages/platform/inventory/object-page"
import { statusBadges } from "@/pages/platform/inventory/status"
import { HealthIcon } from "@/pages/platform/health/health-icon"
import { LicenseDetails } from "@/pages/platform/licensing/license-details"

const businessDetails = (item: InventoryItem): Detail[] => [
  ["Environment", item.environment],
  ["Application", item.application],
  ["Owner", item.owner],
  ["Criticality", item.criticality],
  ["Cost center", item.costCenter],
  ["Compliance scope", item.compliance],
]

// What discovery found, leaving out what doesn't apply, such as AWS for an
// on-premises server.
function discoveredGroups(item: InventoryItem) {
  const groups: { title: string; details: Detail[] }[] = [
    {
      title: "Server",
      details: [
        ["Operating system", item.os],
        ["Hosting", item.hosting],
        ["vCPUs", String(item.cores)],
        ["Memory", `${item.memoryGb} GB`],
        ["Private IP", item.privateIp],
      ],
    },
    {
      title: "AWS",
      details: [
        ["Instance ID", item.instanceId],
        ["Instance type", item.instanceType],
        ["Region", item.region],
        ["Availability zone", item.zone],
        ["Account", item.awsAccount],
      ],
    },
  ]
  return groups
    .map(({ title, details }) => ({
      title,
      details: details.filter(([, value]) => value !== NONE),
    }))
    .filter(({ details }) => details.length > 0)
}

// Such as "2 AGs · Log shipping".
function haLabel(instance: SqlInstance) {
  if (instance.ha.length === 0) return "None"
  const ags = instance.ha.filter(
    ({ kind }) => kind === "Availability group"
  ).length
  const shipping = instance.ha.length - ags
  return [
    ags && (ags > 1 ? `${ags} AGs` : "AG"),
    shipping &&
      (shipping > 1 ? `${shipping} log shipping pairs` : "Log shipping"),
  ]
    .filter(Boolean)
    .join(" · ")
}

function InstancesSection({
  platform,
  instances,
}: {
  platform: Platform
  instances: SqlInstance[]
}) {
  return (
    <SummaryCard
      title="SQL instances"
      icon={DatabaseIcon}
      aside={`${plural(instances.length, "instance")} found`}
    >
      <SimpleTable
        rows={instances}
        rowKey={({ id }) => id}
        empty="No SQL instances found yet"
        columns={[
          {
            header: "Instance",
            cell: (instance) => (
              <TextLink to={instancePath(platform, instance.id)}>
                {instance.isDefault
                  ? `${instance.name} (default)`
                  : instance.name}
              </TextLink>
            ),
          },
          {
            header: "Version",
            cell: ({ version, edition }) => `${version} ${edition}`,
          },
          {
            header: "Databases",
            cell: ({ databases }) =>
              databases.filter(({ system }) => !system).length,
          },
          {
            header: "HA/DR",
            cell: (instance) => (
              <span className="flex items-center gap-2">
                <HealthIcon state={instance.haState} />
                {haLabel(instance)}
              </span>
            ),
          },
          {
            header: "Security",
            cell: ({ findings, security }) => (
              <span className="flex items-center gap-2">
                <HealthIcon state={security} />
                {findings === 0 ? "Pass" : `${findings} failed`}
              </span>
            ),
          },
        ]}
      />
    </SummaryCard>
  )
}

type HealthRow = {
  area: string
  state: HealthState
  status: string
  to: string
}

// One row per area: the server's storage and sizing, then each instance's
// HA/DR and security, named when there's more than one instance.
function healthRows(
  platform: Platform,
  server: ServerHealth,
  instances: SqlInstance[]
): HealthRow[] {
  const tab = (name: string) => serverPath(platform, server.name, name)
  return [
    {
      area: "Storage",
      state: server.storage,
      status: `${server.freePct}% free on the fullest drive`,
      to: tab("storage"),
    },
    {
      area: "Sizing",
      state: server.sizing.state,
      status: server.sizing.verdict,
      to: tab("sizing"),
    },
    ...instances.flatMap((instance): HealthRow[] => {
      const suffix = instance.isDefault ? "" : ` (${instance.name})`
      return [
        {
          area: `HA/DR${suffix}`,
          state: instance.haState,
          status: haLabel(instance),
          to: instancePath(platform, instance.id, "ha"),
        },
        {
          area: `Security${suffix}`,
          state: instance.security,
          status:
            instance.findings === 0
              ? "All checks pass"
              : plural(instance.findings, "finding"),
          to: instancePath(platform, instance.id, "security"),
        },
      ]
    }),
  ]
}

// Each area at a glance, linking to where the detail is.
function HealthSection({
  platform,
  server,
  instances,
}: {
  platform: Platform
  server: ServerHealth
  instances: SqlInstance[]
}) {
  return (
    <SummaryCard
      title="Health"
      icon={HeartPulseIcon}
      aside={`Checked ${formatTime(server.lastChecked)}`}
    >
      <SimpleTable
        rows={healthRows(platform, server, instances)}
        rowKey={({ area }) => area}
        columns={[
          {
            header: "Area",
            cell: ({ area, state }) => (
              <span className="flex items-center gap-2">
                <HealthIcon state={state} />
                {area}
              </span>
            ),
          },
          {
            header: "Status",
            cell: ({ status, to }) => <TextLink to={to}>{status}</TextLink>,
          },
        ]}
      />
    </SummaryCard>
  )
}

function OverviewTab({
  platform,
  item,
  server,
  instances,
  onEdit,
}: {
  platform: Platform
  item: InventoryItem
  server?: ServerHealth
  instances: SqlInstance[]
  onEdit: () => void
}) {
  return (
    // What runs on it on the left; what it is on the right.
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <InstancesSection platform={platform} instances={instances} />
        {server && (
          <HealthSection
            platform={platform}
            server={server}
            instances={instances}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <SummaryCard
          title="Business data"
          icon={BriefcaseBusinessIcon}
          action={
            <Button variant="outline" size="sm" onClick={onEdit}>
              <PencilIcon />
              Edit
            </Button>
          }
        >
          <DetailList details={businessDetails(item)} />
        </SummaryCard>
        <SummaryCard
          title="Discovered data"
          icon={RadarIcon}
          className="bg-muted/50"
          action={
            <span className="text-xs text-muted-foreground">
              {item.lastDiscovered
                ? `Updated ${formatTime(item.lastDiscovered)}`
                : "Not discovered yet"}
            </span>
          }
        >
          {item.lastDiscovered &&
            discoveredGroups(item).map(({ title, details }) => (
              <div key={title} className="flex flex-col gap-2">
                <SectionLabel as="h4">{title}</SectionLabel>
                <DetailList details={details} />
              </div>
            ))}
        </SummaryCard>
      </div>
    </div>
  )
}

// One server: what runs on it, its business and discovered details, and
// its storage, sizing and license.
export default function ServerPage({ platform }: { platform: Platform }) {
  const { name = "" } = useParams()
  const items = useInventory(platform)
  const item = items.find((other) => other.name === name)
  const [editing, setEditing] = useState(false)
  if (!item)
    return <MissingPage platform={platform} kind="server" name={name} />

  // Servers added in the portal have nothing discovered yet.
  const server = findServerHealth(platform, name)
  const instances = instancesOn(platform, name)
  const license = server
    ? licenseSummary(platform).rows.find((row) => row.name === name)
    : undefined
  const isInactive = item.status === "Inactive"
  // Every database file on the server, from all its instances.
  const files = instances.flatMap(({ databases }) =>
    databases.flatMap(({ files }) => files)
  )

  const tabs: PageTab[] = [
    {
      value: "overview",
      label: "Overview",
      content: (
        <OverviewTab
          platform={platform}
          item={item}
          server={server}
          instances={instances}
          onEdit={() => setEditing(true)}
        />
      ),
    },
  ]
  if (server) {
    tabs.push(
      {
        value: "storage",
        label: "Storage",
        marker: <HealthMarker state={server.storage} />,
        content: (
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <FilesSection files={files} />
            <DrivesSection drives={server.drives} />
          </div>
        ),
      },
      {
        value: "sizing",
        label: "Sizing",
        marker: <HealthMarker state={server.sizing.state} />,
        content: <SizingTab server={server} />,
      }
    )
  }
  if (license) {
    tabs.push({
      value: "licensing",
      label: "Licensing",
      marker: (
        <HealthMarker
          state={
            license.risk
              ? "Critical"
              : license.findings.length
                ? "Warning"
                : "OK"
          }
        />
      ),
      content: <LicenseDetails row={license} />,
    })
  }

  return (
    <>
      <PageHeader
        crumbs={[inventoryCrumb(platform)]}
        title={item.name}
        status={
          <Badge variant={statusBadges[item.status]} size="sm">
            {item.status}
          </Badge>
        }
        subtitle={
          <DotList
            items={[
              item.environment,
              item.application,
              item.os !== NONE && item.os,
              item.instanceType !== NONE && item.instanceType,
              item.region !== NONE && item.region,
            ]}
          />
        }
      >
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setInactive(platform, item.name, !isInactive)}
          >
            {isInactive ? "Mark active" : "Mark inactive"}
          </Button>
          <Button size="sm" onClick={() => setEditing(true)}>
            <PencilIcon />
            Edit
          </Button>
        </div>
      </PageHeader>
      {/* The key starts on the first tab for each server. */}
      <PageTabs key={item.name} tabs={tabs} />
      <ItemDialog
        open={editing}
        onOpenChange={setEditing}
        item={item}
        noun="server"
        takenNames={items.map((other) => other.name)}
        onSave={(details) => {
          saveItem(platform, { ...item, ...details })
          setEditing(false)
        }}
      />
    </>
  )
}
