import { ArchiveIcon, DatabaseIcon, NetworkIcon } from "lucide-react"
import { useParams } from "react-router-dom"

import { DotList } from "@/components/dot-list"
import { PageHeader } from "@/components/page-header"
import { PageTabs } from "@/components/page-tabs"
import { Badge } from "@/components/reui/badge"
import { SummaryCard } from "@/components/summary-card"
import { formatTime, timeAgo } from "@/lib/dates"
import { plural } from "@/lib/format"
import { cn } from "@/lib/utils"
import {
  availabilityGroupPath,
  instancePath,
  serverPath,
} from "@/lib/navigation"
import { staffAccounts, type DatabaseUser } from "@/mocks/access"
import { findInstance, type Database, type SqlInstance } from "@/mocks/estate"
import type { HealthState, SecurityCheck } from "@/mocks/health"
import { useInventory } from "@/mocks/inventory"
import type { Platform } from "@/mocks/platforms"
import { ChecksSection, FilesSection } from "@/pages/platform/health/sections"
import { healthText } from "@/pages/platform/health/status"
import { inventoryCrumb } from "@/pages/platform/inventory/object-labels"
import { UsersGrid } from "@/pages/platform/inventory/users-grid"
import {
  FactList,
  HealthBadge,
  HealthMarker,
  MissingPage,
  TextLink,
} from "@/pages/platform/inventory/object-page"

const HOUR = 60 * 60 * 1000

// Full backups are weekly, so one older than 8 days was missed. Log backups
// run every 15 minutes in production.
function backupState(database: Database, isProduction: boolean): HealthState {
  if (database.system || database.state === "Restoring") return "OK"
  if (!database.ha || database.ha.role === "Primary") {
    const full = database.lastFullBackup
    if (!full || Date.now() - full.getTime() > 8 * 24 * HOUR) return "Critical"
    if (database.recoveryModel === "Full" && isProduction) {
      const log = database.lastLogBackup
      if (!log || Date.now() - log.getTime() > HOUR) return "Warning"
    }
  }
  return "OK"
}

function BackupsSection({
  database,
  isProduction,
}: {
  database: Database
  isProduction: boolean
}) {
  const state = backupState(database, isProduction)
  const elsewhere =
    database.state === "Restoring" || database.ha?.role === "Secondary"
  const when = (date: Date | null) =>
    date ? <span title={formatTime(date)}>{timeAgo(date)}</span> : "None"
  return (
    <SummaryCard
      title="Backups"
      icon={ArchiveIcon}
      action={<HealthBadge state={state} />}
    >
      {database.name === "tempdb" ? (
        <p className="text-xs text-muted-foreground">
          TempDB is rebuilt on every restart, so it isn't backed up.
        </p>
      ) : elsewhere ? (
        <p className="text-xs text-muted-foreground">
          Backups run on the primary, not on this copy.
        </p>
      ) : (
        <FactList
          className="sm:grid-cols-2"
          facts={[
            ["Last full", when(database.lastFullBackup)],
            [
              "Last log",
              database.recoveryModel === "Simple"
                ? "Not used (simple recovery)"
                : when(database.lastLogBackup),
            ],
          ]}
        />
      )}
    </SummaryCard>
  )
}

function HaSection({
  platform,
  database,
  isProduction,
}: {
  platform: Platform
  database: Database
  isProduction: boolean
}) {
  const { ha } = database
  const unprotected = !ha && !database.system && isProduction
  return (
    <SummaryCard
      title="HA/DR"
      icon={NetworkIcon}
      action={
        unprotected ? (
          <HealthBadge state="Warning" label="Not protected" />
        ) : undefined
      }
    >
      {ha ? (
        <FactList
          className="sm:grid-cols-2"
          facts={[
            ["Method", ha.kind],
            [
              "Name",
              ha.kind === "Availability group" ? (
                <TextLink to={availabilityGroupPath(platform, ha.name)}>
                  {ha.name}
                </TextLink>
              ) : (
                ha.name
              ),
            ],
            ["This copy", ha.role],
          ]}
        />
      ) : (
        <p
          className={cn(
            "text-xs",
            unprotected ? healthText.Warning : "text-muted-foreground"
          )}
        >
          {database.system
            ? "System databases aren't part of availability groups or log shipping."
            : unprotected
              ? "Not in an availability group or log shipping. Backups are its only recovery."
              : "Not in an availability group or log shipping."}
        </p>
      )}
    </SummaryCard>
  )
}

// The worst failed check, for the Security tab's marker.
function securityState(checks: SecurityCheck[]): HealthState {
  const failed = checks.filter(({ passed }) => !passed)
  if (failed.some(({ severity }) => severity === "High")) return "Critical"
  return failed.length ? "Warning" : "OK"
}

// The database's security checks.
function securityChecks(database: Database): SecurityCheck[] {
  const orphaned = database.users.filter(({ orphaned }) => orphaned).length
  const guest = database.users.find(({ name }) => name === "guest")
  // Guest has to stay on in master, msdb and tempdb.
  const guestMatters = !database.system
  const ownerPeople = database.users.filter(
    ({ name, roles }) =>
      staffAccounts.includes(name) && roles.includes("db_owner")
  )
  const checks = [
    {
      check: "Encrypted at rest (TDE)",
      severity: "High" as const,
      passed: database.encrypted || database.system,
      detail: database.encrypted
        ? "On."
        : database.system
          ? "Not needed for this system database."
          : "Off.",
    },
    {
      check: "Owned by sa",
      severity: "Medium" as const,
      passed: database.owner === "sa",
      detail:
        database.owner === "sa"
          ? "Owned by sa."
          : `Owned by ${database.owner}, a person's login.`,
    },
    {
      check: "No orphaned users",
      severity: "Low" as const,
      passed: orphaned === 0,
      detail: orphaned
        ? `${plural(orphaned, "user")} ${orphaned === 1 ? "has" : "have"} no login.`
        : "None found.",
    },
    ...(guestMatters
      ? [
          {
            check: "Guest disabled",
            severity: "Medium" as const,
            passed: !guest || guest.disabled,
            detail:
              !guest || guest.disabled
                ? "Guest can't connect."
                : "Guest can connect, so every login can read what guest can.",
          },
          {
            check: "db_owner only through groups",
            severity: "Medium" as const,
            passed: ownerPeople.length === 0,
            detail: ownerPeople.length
              ? `${ownerPeople.map(({ name }) => name).join(", ")} has db_owner directly.`
              : "No person has db_owner directly.",
          },
        ]
      : []),
  ]
  return checks
}

// Backups, HA/DR and files on the left; what the database is on the right.
function OverviewTab({
  platform,
  instance,
  database,
  isProduction,
}: {
  platform: Platform
  instance: SqlInstance
  database: Database
  isProduction: boolean
}) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <BackupsSection database={database} isProduction={isProduction} />
        <HaSection
          platform={platform}
          database={database}
          isProduction={isProduction}
        />
        <FilesSection files={database.files} showDatabase={false} />
      </div>
      <SummaryCard title="Database" icon={DatabaseIcon} className="bg-muted/50">
        <FactList
          className="sm:grid-cols-2"
          facts={[
            [
              "Instance",
              <TextLink to={instancePath(platform, instance.id)}>
                {instance.id}
              </TextLink>,
            ],
            ["State", database.state],
            ["Size", `${database.sizeGb} GB`],
            ["Recovery model", database.recoveryModel],
            ["Compatibility level", String(database.compatibility)],
            ["Owner", database.owner],
          ]}
        />
      </SummaryCard>
    </div>
  )
}

// Every user on the left; one card on the right with the user counts, then
// the checks. The users need the width, so it stacks below 2xl.
function SecurityTab({
  database,
  checks,
}: {
  database: Database
  checks: SecurityCheck[]
}) {
  const { users } = database
  const count = (test: (user: DatabaseUser) => boolean) =>
    String(users.filter(test).length)
  const restoring = database.state === "Restoring"
  return (
    <div className="grid items-start gap-4 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-2">
        {restoring ? (
          <p className="text-xs text-muted-foreground">
            A restoring database can't be read, so its users show once it's
            brought online. They match the primary's.
          </p>
        ) : (
          <UsersGrid users={users} />
        )}
      </div>
      <ChecksSection checks={checks} title="Security">
        {restoring ? (
          <p className="text-xs text-muted-foreground">
            Can't be read while restoring.
          </p>
        ) : (
          <FactList
            className="sm:grid-cols-2"
            facts={[
              ["Windows users", count(({ type }) => type === "Windows user")],
              ["Windows groups", count(({ type }) => type === "Windows group")],
              ["SQL users", count(({ type }) => type === "SQL user")],
              [
                "With db_owner",
                count(({ roles }) => roles.includes("db_owner")),
              ],
            ]}
          />
        )}
      </ChecksSection>
    </div>
  )
}

// One database: where it lives, its files, backups, HA/DR and security.
export default function DatabasePage({ platform }: { platform: Platform }) {
  const { instance: id = "", database: name = "" } = useParams()
  const items = useInventory(platform)
  const instance = findInstance(platform, id)
  const database = instance?.databases.find((other) => other.name === name)
  const item = items.find(({ name: server }) => server === instance?.server)
  if (!instance || !database || !item)
    return (
      <MissingPage platform={platform} kind="database" name={`${id}/${name}`} />
    )
  const isProduction = item.environment === "Production"
  const checks = securityChecks(database)

  return (
    <>
      <PageHeader
        crumbs={[
          inventoryCrumb(platform),
          { label: instance.server, to: serverPath(platform, instance.server) },
          {
            label: instance.name,
            to: instancePath(platform, instance.id, "databases"),
          },
        ]}
        title={database.name}
        status={
          <Badge
            variant={
              database.state === "Online" ? "success-light" : "info-light"
            }
            size="sm"
          >
            {database.state}
          </Badge>
        }
        subtitle={
          <DotList
            items={[
              database.system ? "System database" : "User database",
              `${database.sizeGb} GB`,
              `${database.recoveryModel} recovery`,
              instance.id,
            ]}
          />
        }
      />
      {/* The key starts on the first tab for each database. */}
      <PageTabs
        key={`${instance.id}/${database.name}`}
        tabs={[
          {
            value: "overview",
            label: "Overview",
            content: (
              <OverviewTab
                platform={platform}
                instance={instance}
                database={database}
                isProduction={isProduction}
              />
            ),
          },
          {
            value: "security",
            label: "Security",
            marker: <HealthMarker state={securityState(checks)} />,
            content: <SecurityTab database={database} checks={checks} />,
          },
        ]}
      />
    </>
  )
}
