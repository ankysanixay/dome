import {
  ArrowRightLeftIcon,
  DatabaseIcon,
  NetworkIcon,
  ServerIcon,
} from "lucide-react"
import { useParams } from "react-router-dom"

import { DotList } from "@/components/dot-list"
import { StatusLabel } from "@/components/grid/cells"
import { PageHeader } from "@/components/page-header"
import { SimpleTable } from "@/components/simple-table"
import { SummaryCard } from "@/components/summary-card"
import { formatTime, timeAgo } from "@/lib/dates"
import { plural } from "@/lib/format"
import { databasePath, instancePath } from "@/lib/navigation"
import { findAvailabilityGroup, findDatabase } from "@/mocks/estate"
import type { Platform } from "@/mocks/platforms"
import { HealthIcon } from "@/pages/platform/health/health-icon"
import { syncColors } from "@/pages/platform/health/status"
import { inventoryCrumb } from "@/pages/platform/inventory/object-labels"
import {
  FactList,
  HealthBadge,
  MissingPage,
  TextLink,
} from "@/pages/platform/inventory/object-page"

const formatSize = (gb: number) =>
  gb >= 1000 ? `${(gb / 1000).toFixed(1)} TB` : `${gb} GB`

// One availability group: its replicas across servers, the databases in
// it, and its failovers.
export default function AgPage({ platform }: { platform: Platform }) {
  const { name = "" } = useParams()
  const group = findAvailabilityGroup(platform, name)
  if (!group)
    return (
      <MissingPage platform={platform} kind="availability group" name={name} />
    )

  const overTarget = group.rpoMinutes > group.rpoTarget
  // Each database as the primary holds it: backups run there.
  const databases = group.databases.map((database) => ({
    ...database,
    detail: findDatabase(platform, database.instance, database.name),
  }))
  return (
    <>
      <PageHeader
        crumbs={[inventoryCrumb(platform), { label: "Availability groups" }]}
        title={group.name}
        status={<HealthBadge state={group.state} />}
        subtitle={
          <DotList
            items={[
              group.listener,
              `Primary ${group.primary}`,
              plural(group.replicas.length, "replica"),
            ]}
          />
        }
      />
      {/* Where it runs and what it holds on the left; the group itself
          and how it has failed over on the right. */}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <SummaryCard
            title="Replicas"
            icon={ServerIcon}
            action={plural(group.replicas.length, "replica")}
          >
            <SimpleTable
              rows={group.replicas}
              rowKey={({ name: replica }) => replica}
              columns={[
                {
                  header: "Replica",
                  cell: ({ name: replica, instance }) =>
                    instance ? (
                      <TextLink to={instancePath(platform, instance, "ha")}>
                        {replica}
                      </TextLink>
                    ) : (
                      <span className="flex flex-col">
                        <span className="whitespace-nowrap">{replica}</span>
                        <span className="text-xs text-muted-foreground">
                          Not in the inventory
                        </span>
                      </span>
                    ),
                },
                { header: "Role", cell: ({ role }) => role },
                { header: "Commit", cell: ({ mode }) => mode },
                {
                  header: "Region",
                  cell: ({ region }) => (
                    <span className="whitespace-nowrap">{region}</span>
                  ),
                },
                {
                  header: "State",
                  cell: ({ state }) => (
                    <StatusLabel label={state} color={syncColors[state]} />
                  ),
                },
                {
                  header: "Behind",
                  cell: ({ queueMb }) => (
                    <span className="whitespace-nowrap">
                      {queueMb > 0 ? `${queueMb.toLocaleString()} MB` : "—"}
                    </span>
                  ),
                },
              ]}
            />
          </SummaryCard>
          <SummaryCard
            title="Databases"
            icon={DatabaseIcon}
            action={plural(group.databases.length, "database")}
          >
            <SimpleTable
              rows={databases}
              rowKey={({ instance, name: database }) =>
                `${instance}/${database}`
              }
              columns={[
                {
                  header: "Database",
                  cell: ({ instance, name: database }) => (
                    <TextLink to={databasePath(platform, instance, database)}>
                      {database}
                    </TextLink>
                  ),
                },
                {
                  header: "Size",
                  cell: ({ detail }) =>
                    detail ? formatSize(detail.sizeGb) : "—",
                },
                {
                  header: "Recovery",
                  cell: ({ detail }) => detail?.recoveryModel ?? "—",
                },
                {
                  header: "Last full",
                  cell: ({ detail }) => (
                    <span className="whitespace-nowrap">
                      {detail?.lastFullBackup
                        ? timeAgo(detail.lastFullBackup)
                        : "—"}
                    </span>
                  ),
                },
                {
                  header: "Last log",
                  cell: ({ detail }) => (
                    <span className="whitespace-nowrap">
                      {detail?.lastLogBackup
                        ? timeAgo(detail.lastLogBackup)
                        : "—"}
                    </span>
                  ),
                },
                {
                  header: "Encrypted",
                  align: "center",
                  cell: ({ detail }) =>
                    detail ? (detail.encrypted ? "Yes" : "No") : "—",
                },
              ]}
            />
          </SummaryCard>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <SummaryCard
            title="Availability Group"
            icon={NetworkIcon}
            className="bg-muted/50"
          >
            <FactList
              className="sm:grid-cols-2"
              facts={[
                ["Listener", group.listener ?? "None"],
                [
                  "Primary",
                  <TextLink to={instancePath(platform, group.primary)}>
                    {group.primary}
                  </TextLink>,
                ],
                [
                  "Data loss if failed now",
                  <span className="flex items-center gap-1.5">
                    {overTarget && (
                      <HealthIcon state="Warning" label="Over target" />
                    )}
                    {group.rpoMinutes} min (target {group.rpoTarget} min)
                  </span>,
                ],
                ["Time to fail over", `About ${group.rtoMinutes} min`],
                [
                  "Last failover test",
                  group.lastFailoverTest
                    ? formatTime(group.lastFailoverTest)
                    : "Never",
                ],
                ["Databases", String(group.databases.length)],
              ]}
            />
          </SummaryCard>
          <SummaryCard title="Failovers" icon={ArrowRightLeftIcon}>
            {group.failovers.length === 0 ? (
              <p className="text-xs text-muted-foreground">No failovers yet.</p>
            ) : (
              <ul className="flex flex-col divide-y text-xs">
                {group.failovers.map((failover) => (
                  <li
                    key={failover.at.getTime()}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex items-center gap-1.5 font-medium">
                        {failover.reason === "Unplanned" && (
                          <HealthIcon state="Warning" label="Unplanned" />
                        )}
                        {failover.reason}
                      </span>
                      <span className="text-muted-foreground">
                        {failover.from} to {failover.to}
                      </span>
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {formatTime(failover.at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SummaryCard>
        </div>
      </div>
    </>
  )
}
