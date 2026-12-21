import { useParams } from "react-router-dom"

import { DetailSection } from "@/components/detail-section"
import { DotList } from "@/components/dot-list"
import { StatusLabel } from "@/components/grid/cells"
import { PageHeader } from "@/components/page-header"
import { SimpleTable } from "@/components/simple-table"
import { formatTime } from "@/lib/dates"
import { plural } from "@/lib/format"
import { cn } from "@/lib/utils"
import { databasePath, instancePath } from "@/lib/navigation"
import { findAvailabilityGroup } from "@/mocks/estate"
import type { Platform } from "@/mocks/platforms"
import { healthText, syncColors } from "@/pages/platform/health/status"
import { inventoryCrumb } from "@/pages/platform/inventory/object-labels"
import {
  FactList,
  HealthBadge,
  MissingPage,
  TextLink,
} from "@/pages/platform/inventory/object-page"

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
  return (
    <>
      <PageHeader
        section={platform}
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
      <DetailSection title="Overview">
        <FactList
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
              <span className={cn(overTarget && healthText.Warning)}>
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
      </DetailSection>
      <DetailSection title="Replicas">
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
                  <span>
                    {replica}{" "}
                    <span className="text-xs text-muted-foreground">
                      (not in the inventory)
                    </span>
                  </span>
                ),
            },
            { header: "Role", cell: ({ role }) => role },
            { header: "Commit", cell: ({ mode }) => mode },
            { header: "Region", cell: ({ region }) => region },
            {
              header: "State",
              cell: ({ state }) => (
                <StatusLabel label={state} color={syncColors[state]} />
              ),
            },
            {
              header: "Behind",
              cell: ({ queueMb }) =>
                queueMb > 0 ? `${queueMb.toLocaleString()} MB` : "—",
            },
          ]}
        />
      </DetailSection>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <DetailSection title="Databases">
          <ul className="flex flex-col gap-2 text-sm">
            {group.databases.map((database) => (
              <li key={database.name}>
                <TextLink
                  to={databasePath(platform, database.instance, database.name)}
                >
                  {database.name}
                </TextLink>
              </li>
            ))}
          </ul>
        </DetailSection>
        <DetailSection title="Failovers">
          <SimpleTable
            rows={group.failovers}
            rowKey={({ at }) => at.getTime()}
            empty="No failovers yet"
            columns={[
              { header: "When", cell: ({ at }) => formatTime(at) },
              { header: "Why", cell: ({ reason }) => reason },
              { header: "From", cell: ({ from }) => from },
              { header: "To", cell: ({ to }) => to },
            ]}
          />
        </DetailSection>
      </div>
    </>
  )
}
