import { useParams } from "react-router-dom"

import { DetailSection } from "@/components/detail-section"
import { DotList } from "@/components/dot-list"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/reui/badge"
import { formatTime, timeAgo } from "@/lib/dates"
import { plural } from "@/lib/format"
import { cn } from "@/lib/utils"
import {
  availabilityGroupPath,
  instancePath,
  serverPath,
} from "@/lib/navigation"
import { staffAccounts } from "@/mocks/access"
import { findInstance, type Database } from "@/mocks/estate"
import type { HealthState } from "@/mocks/health"
import { useInventory } from "@/mocks/inventory"
import type { Platform } from "@/mocks/platforms"
import { CheckList } from "@/pages/platform/health/check-list"
import { FilesSection } from "@/pages/platform/health/sections"
import { healthText } from "@/pages/platform/health/status"
import { inventoryCrumb } from "@/pages/platform/inventory/object-labels"
import { UsersGrid } from "@/pages/platform/inventory/users-grid"
import {
  FactList,
  HealthBadge,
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
    <DetailSection title="Backups" aside={<HealthBadge state={state} />}>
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
    </DetailSection>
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
    <DetailSection
      title="HA/DR"
      aside={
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
    </DetailSection>
  )
}

function SecuritySection({ database }: { database: Database }) {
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
      passed: database.encrypted || database.system,
      detail: database.encrypted
        ? "On."
        : database.system
          ? "Not needed for this system database."
          : "Off.",
    },
    {
      check: "Owned by sa",
      passed: database.owner === "sa",
      detail:
        database.owner === "sa"
          ? "Owned by sa."
          : `Owned by ${database.owner}, a person's login.`,
    },
    {
      check: "No orphaned users",
      passed: orphaned === 0,
      detail: orphaned
        ? `${plural(orphaned, "user")} ${orphaned === 1 ? "has" : "have"} no login.`
        : "None found.",
    },
    ...(guestMatters
      ? [
          {
            check: "Guest disabled",
            passed: !guest || guest.disabled,
            detail:
              !guest || guest.disabled
                ? "Guest can't connect."
                : "Guest can connect, so every login can read what guest can.",
          },
          {
            check: "db_owner only through groups",
            passed: ownerPeople.length === 0,
            detail: ownerPeople.length
              ? `${ownerPeople.map(({ name }) => name).join(", ")} has db_owner directly.`
              : "No person has db_owner directly.",
          },
        ]
      : []),
  ]
  return (
    <DetailSection
      title="Security"
      aside={
        <span className="text-xs text-muted-foreground">
          {database.state === "Restoring"
            ? "Can't be read while restoring"
            : `${database.users.length} users`}
        </span>
      }
    >
      <CheckList checks={checks} />
    </DetailSection>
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

  return (
    <>
      <PageHeader
        section={platform}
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
      <DetailSection title="Details">
        <FactList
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
      </DetailSection>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <BackupsSection database={database} isProduction={isProduction} />
        <HaSection
          platform={platform}
          database={database}
          isProduction={isProduction}
        />
        <SecuritySection database={database} />
        <FilesSection files={database.files} showDatabase={false} />
      </div>
      {database.state === "Restoring" ? (
        <DetailSection title="Users">
          <p className="text-xs text-muted-foreground">
            A restoring database can't be read, so its users show once it's
            brought online. They match the primary's.
          </p>
        </DetailSection>
      ) : (
        <>
          <h2 className="mt-2 text-base font-semibold">Users</h2>
          <UsersGrid users={database.users} />
        </>
      )}
    </>
  )
}
