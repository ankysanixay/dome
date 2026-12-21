import { useParams } from "react-router-dom"

import { DetailSection } from "@/components/detail-section"
import { DotList } from "@/components/dot-list"
import { PageHeader } from "@/components/page-header"
import { PageTabs } from "@/components/page-tabs"
import { Badge } from "@/components/reui/badge"
import { SimpleTable } from "@/components/simple-table"
import { timeAgo } from "@/lib/dates"
import { plural } from "@/lib/format"
import {
  availabilityGroupPath,
  databasePath,
  instancePath,
  serverPath,
} from "@/lib/navigation"
import {
  findInstance,
  type Database,
  type HaMembership,
  type SqlInstance,
} from "@/mocks/estate"
import { isUnused, UNUSED_DAYS, type Login } from "@/mocks/access"
import { sqlLifecycle } from "@/mocks/health"
import { useInventory } from "@/mocks/inventory"
import type { Platform } from "@/mocks/platforms"
import { ChecksSection } from "@/pages/platform/health/sections"
import {
  instanceKind,
  inventoryCrumb,
} from "@/pages/platform/inventory/object-labels"
import {
  FactList,
  HealthBadge,
  HealthMarker,
  MissingPage,
  TextLink,
} from "@/pages/platform/inventory/object-page"
import { statusBadges } from "@/pages/platform/inventory/status"
import { LoginsGrid } from "@/pages/platform/inventory/logins-grid"
import { ServerJobs } from "@/pages/platform/jobs/server-jobs"

const formatSize = (gb: number) =>
  gb >= 1000 ? `${(gb / 1000).toFixed(1)} TB` : `${gb} GB`

function supportLine(version: string) {
  const lifecycle = sqlLifecycle[version]
  if (!lifecycle) return "Unknown"
  const date = lifecycle.supportEnds.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
  return lifecycle.supportEnds.getTime() < Date.now() ? `Ended ${date}` : date
}

function OverviewTab({
  platform,
  instance,
}: {
  platform: Platform
  instance: SqlInstance
}) {
  const user = instance.databases.filter(({ system }) => !system)
  return (
    <>
      <DetailSection title="Instance">
        <FactList
          facts={[
            [
              "Server",
              <TextLink to={serverPath(platform, instance.server)}>
                {instance.server}
              </TextLink>,
            ],
            ["Instance name", instance.name],
            ["Version", `SQL Server ${instance.version}`],
            ["Edition", instance.edition],
            ["Support ends", supportLine(instance.version)],
            ["Port", String(instance.port)],
            ["Collation", instance.collation],
            ["Service account", instance.serviceAccount],
            [
              "Max server memory",
              instance.maxServerMemoryGb === null
                ? "Not set"
                : `${instance.maxServerMemoryGb} GB`,
            ],
          ]}
        />
      </DetailSection>
      <DetailSection title="At a glance">
        <FactList
          facts={[
            [
              "Databases",
              <TextLink to={instancePath(platform, instance.id, "databases")}>
                {plural(user.length, "user database")}
              </TextLink>,
            ],
            [
              "Data",
              formatSize(
                Math.round(user.reduce((sum, { sizeGb }) => sum + sizeGb, 0))
              ),
            ],
            [
              "HA/DR",
              <TextLink to={instancePath(platform, instance.id, "ha")}>
                {instance.ha.length === 0
                  ? "None"
                  : plural(
                      instance.ha.length,
                      "group or pair",
                      "groups or pairs"
                    )}
              </TextLink>,
            ],
            [
              "Security",
              <TextLink to={instancePath(platform, instance.id, "security")}>
                {instance.findings === 0
                  ? "All checks pass"
                  : plural(instance.findings, "finding")}
              </TextLink>,
            ],
          ]}
        />
      </DetailSection>
    </>
  )
}

function backupLine(database: Database) {
  if (database.name === "tempdb") return "Not backed up"
  if (!database.lastFullBackup) return "On the primary"
  return timeAgo(database.lastFullBackup)
}

function DatabasesTab({
  platform,
  instance,
}: {
  platform: Platform
  instance: SqlInstance
}) {
  // User databases first, then the system ones.
  const rows = [...instance.databases].sort(
    (a, b) => Number(a.system) - Number(b.system)
  )
  return (
    <DetailSection
      title="Databases"
      aside={
        <span className="text-xs text-muted-foreground">
          {plural(rows.filter(({ system }) => !system).length, "user database")}
          , {rows.filter(({ system }) => system).length} system
        </span>
      }
    >
      <SimpleTable
        rows={rows}
        rowKey={({ name }) => name}
        columns={[
          {
            header: "Database",
            cell: (database) => (
              <span className="flex items-center gap-2">
                <TextLink
                  to={databasePath(platform, instance.id, database.name)}
                >
                  {database.name}
                </TextLink>
                {database.system && (
                  <Badge variant="neutral-light" size="sm">
                    System
                  </Badge>
                )}
              </span>
            ),
          },
          {
            header: "State",
            cell: ({ state }) =>
              state === "Online" ? (
                state
              ) : (
                <Badge variant="info-light" size="sm">
                  {state}
                </Badge>
              ),
          },
          { header: "Size", cell: ({ sizeGb }) => formatSize(sizeGb) },
          { header: "Recovery", cell: ({ recoveryModel }) => recoveryModel },
          {
            header: "HA/DR",
            cell: ({ ha, system }) =>
              ha ? (
                `${ha.kind === "Availability group" ? "AG" : "Log shipping"} ${ha.role.toLowerCase()}`
              ) : (
                <span className="text-muted-foreground">
                  {system ? "—" : "None"}
                </span>
              ),
          },
          { header: "Last full backup", cell: backupLine },
          {
            header: "Encrypted",
            cell: ({ encrypted }) => (encrypted ? "Yes" : "No"),
          },
        ]}
      />
    </DetailSection>
  )
}

function MembershipSection({
  platform,
  instance,
  membership,
}: {
  platform: Platform
  instance: SqlInstance
  membership: HaMembership
}) {
  const isAg = membership.kind === "Availability group"
  return (
    <DetailSection
      title={membership.kind}
      aside={<HealthBadge state={membership.state} />}
    >
      <FactList
        facts={[
          [
            "Name",
            isAg ? (
              <TextLink to={availabilityGroupPath(platform, membership.name)}>
                {membership.name}
              </TextLink>
            ) : (
              membership.name
            ),
          ],
          ["This instance", membership.role],
          [
            membership.partners.length > 1 ? "Partners" : "Partner",
            membership.partners.length ? (
              <span className="flex flex-col">
                {membership.partners.map((partner) => (
                  <TextLink key={partner} to={instancePath(platform, partner)}>
                    {partner}
                  </TextLink>
                ))}
              </span>
            ) : (
              "Outside the inventory"
            ),
          ],
          [
            "Databases",
            <span className="flex flex-col">
              {membership.databases.map((name) => (
                <TextLink
                  key={name}
                  to={databasePath(platform, instance.id, name)}
                >
                  {name}
                </TextLink>
              ))}
            </span>,
          ],
        ]}
      />
    </DetailSection>
  )
}

function HaTab({
  platform,
  instance,
}: {
  platform: Platform
  instance: SqlInstance
}) {
  const unprotected = instance.databases.filter(
    ({ system, ha }) => !system && !ha
  )
  if (instance.ha.length === 0)
    return (
      <DetailSection>
        <p className="text-sm text-muted-foreground">
          No availability group or log shipping. Backups are this instance's
          only recovery.
        </p>
      </DetailSection>
    )
  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {instance.ha.map((membership) => (
          <MembershipSection
            key={membership.name}
            platform={platform}
            instance={instance}
            membership={membership}
          />
        ))}
      </div>
      {unprotected.length > 0 && (
        <DetailSection title="Not protected">
          <p className="text-xs text-muted-foreground">
            {unprotected.length === 1
              ? "This database isn't"
              : "These databases aren't"}{" "}
            in an availability group or log shipping. Backups are their only
            recovery.
          </p>
          <DotList
            className="text-xs"
            items={unprotected.map(({ name }) => (
              <TextLink
                key={name}
                to={databasePath(platform, instance.id, name)}
              >
                {name}
              </TextLink>
            ))}
          />
        </DetailSection>
      )}
    </>
  )
}

function SecurityTab({ instance }: { instance: SqlInstance }) {
  const user = instance.databases.filter(({ system }) => !system)
  const encrypted = user.filter(({ encrypted }) => encrypted).length
  const { logins } = instance
  const count = (test: (login: Login) => boolean) =>
    String(logins.filter(test).length)
  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ChecksSection checks={instance.checks} />
        <div className="flex flex-col gap-4">
          <DetailSection title="Logins">
            <FactList
              className="sm:grid-cols-2"
              facts={[
                [
                  "Sysadmin members",
                  count(({ serverRoles }) => serverRoles.includes("sysadmin")),
                ],
                ["Windows logins", count(({ type }) => type !== "SQL login")],
                ["SQL logins", count(({ type }) => type === "SQL login")],
                [`Unused ${UNUSED_DAYS}+ days`, count(isUnused)],
                ["Disabled", count(({ disabled }) => disabled)],
                ["Service account", instance.serviceAccount],
              ]}
            />
          </DetailSection>
          <DetailSection title="Encryption">
            <FactList
              className="sm:grid-cols-2"
              facts={[
                ["User databases encrypted", `${encrypted} of ${user.length}`],
                [
                  "TempDB",
                  instance.databases.find(({ name }) => name === "tempdb")
                    ?.encrypted
                    ? "Encrypted"
                    : "Not encrypted",
                ],
              ]}
            />
          </DetailSection>
        </div>
      </div>
      <h2 className="mt-2 text-base font-semibold">Logins</h2>
      <LoginsGrid logins={logins} />
      <p className="text-xs text-muted-foreground">
        Last login comes from the login audit. AD groups are listed as groups;
        their members aren't.
      </p>
    </>
  )
}

// One SQL instance: its databases, HA/DR, jobs and security.
export default function InstancePage({ platform }: { platform: Platform }) {
  const { instance: id = "" } = useParams()
  const items = useInventory(platform)
  const instance = findInstance(platform, id)
  const item = items.find(({ name }) => name === instance?.server)
  if (!instance || !item)
    return <MissingPage platform={platform} kind="SQL instance" name={id} />

  return (
    <>
      <PageHeader
        section={platform}
        crumbs={[
          inventoryCrumb(platform),
          { label: instance.server, to: serverPath(platform, instance.server) },
        ]}
        // The server is the crumb before it, so the title is the instance's
        // own name, as the database pages' trail shows it.
        title={instance.name}
        status={
          <Badge variant={statusBadges[item.status]} size="sm">
            {item.status}
          </Badge>
        }
        subtitle={
          <DotList
            items={[
              `Connect to ${instance.id}`,
              instanceKind(instance),
              `SQL Server ${instance.version} ${instance.edition}`,
              item.environment,
              item.application,
            ]}
          />
        }
      />
      {/* The key starts on the first tab for each instance. */}
      <PageTabs
        key={instance.id}
        tabs={[
          {
            value: "overview",
            label: "Overview",
            content: <OverviewTab platform={platform} instance={instance} />,
          },
          {
            value: "databases",
            label: "Databases",
            content: <DatabasesTab platform={platform} instance={instance} />,
          },
          {
            value: "ha",
            label: "HA/DR",
            marker: <HealthMarker state={instance.haState} />,
            content: <HaTab platform={platform} instance={instance} />,
          },
          {
            value: "jobs",
            label: "Jobs",
            content: (
              <ServerJobs
                platform={platform}
                server={{ name: instance.id, version: instance.version }}
              />
            ),
          },
          {
            value: "security",
            label: "Security",
            marker: <HealthMarker state={instance.security} />,
            content: <SecurityTab instance={instance} />,
          },
        ]}
      />
    </>
  )
}
