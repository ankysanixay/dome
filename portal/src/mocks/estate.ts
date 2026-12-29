// The SQL Server estate as discovery would find it: the SQL instances on
// each server, their databases, and the availability groups and log
// shipping between them. Built from the inventory and health samples, so
// all of it is made up.
import {
  buildLogins,
  buildUsers,
  type DatabaseUser,
  type Login,
} from "@/mocks/access"
import type { Platform } from "@/mocks/platforms"
import { inventory, type InventoryItem } from "@/mocks/inventory"
import {
  securityChecks,
  securityState,
  serverHealth,
  type DatabaseFile,
  type HealthState,
  type HighAvailability,
  type Replica,
  type SecurityCheck,
  type ServerHealth,
} from "@/mocks/health"

export type HaKind = "Availability group" | "Log shipping"

// One availability group or log shipping pair an instance takes part in.
// An instance can be in several, with a different role in each.
export type HaMembership = {
  kind: HaKind
  // The availability group's name, or "From → To" for log shipping.
  name: string
  role: "Primary" | "Secondary"
  state: HealthState
  // The databases it protects.
  databases: string[]
  // The other instances, by ID. Replicas outside the inventory are left out.
  partners: string[]
  // Every replica, this one included, and the group's recovery times.
  replicas: Replica[]
  listener?: string
  rpoMinutes?: number
  rtoMinutes?: number
  rpoTarget?: number
  lastFailoverTest?: Date
}

export type DatabaseState = "Online" | "Restoring"

export type Database = {
  // The instance's ID.
  instance: string
  name: string
  system: boolean
  state: DatabaseState
  sizeGb: number
  files: DatabaseFile[]
  recoveryModel: "Full" | "Simple"
  compatibility: number
  owner: string
  encrypted: boolean
  // Empty while restoring, since it can't be read.
  users: DatabaseUser[]
  // Null when it isn't backed up here, such as on a secondary.
  lastFullBackup: Date | null
  lastLogBackup: Date | null
  // What protects it, if anything.
  ha?: { kind: HaKind; name: string; role: "Primary" | "Secondary" }
}

export type SqlInstance = {
  // "SQLPRD-001" for a default instance, "SQLPRD-001\REPORTING" for a named one.
  id: string
  server: string
  // MSSQLSERVER for the default instance.
  name: string
  isDefault: boolean
  version: string
  edition: string
  port: number
  collation: string
  serviceAccount: string
  maxServerMemoryGb: number | null
  ha: HaMembership[]
  haState: HealthState
  databases: Database[]
  checks: SecurityCheck[]
  findings: number
  security: HealthState
  logins: Login[]
}

export type Failover = {
  at: Date
  from: string
  to: string
  reason: "Failover test" | "Patching" | "Unplanned"
}

// A replica, with the instance it is when that's in the inventory.
export type AgReplica = Replica & { instance?: string }

export type AvailabilityGroup = {
  name: string
  listener?: string
  primary: string
  replicas: AgReplica[]
  databases: { instance: string; name: string }[]
  state: HealthState
  rpoMinutes: number
  rtoMinutes: number
  rpoTarget: number
  lastFailoverTest?: Date
  failovers: Failover[]
}

export type Estate = {
  instances: SqlInstance[]
  availabilityGroups: AvailabilityGroup[]
}

const DAY = 24 * 60 * 60 * 1000
const MINUTE = 60 * 1000
const ago = (ms: number) => new Date(Date.now() - ms)

export const DEFAULT_INSTANCE = "MSSQLSERVER"

const compatibilityLevels: Record<string, number> = {
  "2008 R2": 100,
  "2012": 110,
  "2014": 120,
  "2016": 130,
  "2017": 140,
  "2019": 150,
  "2022": 160,
  "2025": 170,
}

// Every ninth server from the third also runs a Reporting Services instance.
const hasReporting = (index: number) => index % 9 === 2

const rank: Record<HealthState, number> = { OK: 0, Warning: 1, Critical: 2 }
const worst = (states: HealthState[]) =>
  states.reduce((a, b) => (rank[b] > rank[a] ? b : a), "OK" as HealthState)

// Such as "prd", for service account names.
const envCode = ({ environment }: InventoryItem) =>
  ({ Production: "prd", UAT: "uat", Development: "dev" })[environment] ??
  environment.toLowerCase()

const appDatabase = (item: InventoryItem) => item.application.replace(/\s/g, "")

function countFrom(checks: SecurityCheck[], check: string) {
  const detail = checks.find((other) => other.check === check)?.detail ?? ""
  return Number(detail.match(/\d+/)?.[0] ?? 0)
}

// A small database's files: data on the data drive, log on the log drive.
function smallFiles(
  database: string,
  server: ServerHealth,
  dataGb: number
): DatabaseFile[] {
  const [, data, log] = server.drives
  return [
    { database, kind: "Data", drive: data.path, sizeGb: dataGb, usedPct: 70 },
    {
      database,
      kind: "Log",
      drive: log.path,
      sizeGb: Math.max(0.1, Math.round(dataGb * 2.5) / 10),
      usedPct: 12,
    },
  ]
}

const sizeOf = (files: DatabaseFile[]) =>
  Math.round(files.reduce((sum, { sizeGb }) => sum + sizeGb, 0) * 10) / 10

// System databases have dbo and guest. Guest stays on in master, msdb and
// tempdb, which SQL Server needs.
function systemUsers(database: string): DatabaseUser[] {
  const builtIn = (name: string, disabled: boolean): DatabaseUser => ({
    name,
    login: name === "dbo" ? "sa" : null,
    type: "SQL user",
    roles: name === "dbo" ? ["db_owner"] : [],
    permissions: [],
    orphaned: false,
    disabled,
  })
  return [builtIn("dbo", false), builtIn("guest", database === "model")]
}

// How many user databases each login has a user in.
function countDatabases(logins: Login[], databases: Database[]) {
  for (const login of logins)
    login.databases = databases.filter(
      ({ system, users }) =>
        !system && users.some((user) => user.login === login.name)
    ).length
}

function memberships(
  server: ServerHealth,
  instanceOf: (name: string) => string | undefined
): (HaMembership & { source: HighAvailability })[] {
  return [server.ha, ...server.moreHa]
    .filter((ha) => ha.kind !== "None" && ha.role !== "None")
    .map((ha) => ({
      kind: ha.kind as HaKind,
      name: ha.name,
      role: ha.role as HaMembership["role"],
      state: ha.state,
      databases: [],
      replicas: ha.replicas,
      partners: ha.replicas
        .filter(({ name }) => name !== server.name)
        .map(({ name }) => instanceOf(name))
        .filter((id): id is string => Boolean(id)),
      source: ha,
    }))
}

function build(): Estate {
  const items = inventory["SQL Server"]
  const health = serverHealth("SQL Server")
  const byName = new Map(items.map((item, index) => [item.name, index]))
  // A replica's default instance has the server's name.
  const instanceOf = (name: string) => (byName.has(name) ? name : undefined)

  const instances: SqlInstance[] = []
  const groups = new Map<string, AvailabilityGroup>()

  items.forEach((item, index) => {
    const server = health[index]
    const ha = memberships(server, instanceOf)
    const isProduction = item.environment === "Production"
    const [main, ...more] = ha
    // A secondary holds its primary's databases, not ones of its own.
    const mainPrimary =
      main?.role === "Secondary" ? main.source.replicas[0].name : item.name
    const primaryItem = items[byName.get(mainPrimary) ?? index]
    const app = appDatabase(primaryItem)
    const tde = server.checks.find(({ check }) =>
      check.startsWith("Encryption")
    )
    const encrypted = tde?.passed ?? true
    const orphans = countFrom(server.checks, "No orphaned users")
    const serviceAccount = `CORP\\svc-sql-${envCode(item)}`
    const logins = buildLogins({
      checks: server.checks,
      index,
      app: app.toLowerCase(),
      appName: primaryItem.application,
      serviceAccount,
      agentAccount: "NT SERVICE\\SQLSERVERAGENT",
    })
    const fullAgo = ((index % 6) + 1) * DAY + (index % 5) * 60 * MINUTE
    const logAgo = ((index % 14) + 1) * MINUTE

    // Which membership protects each user database.
    const protection = new Map<string, HaMembership>()
    if (main) protection.set(app, main)
    for (const extra of more) {
      if (extra.kind === "Availability group")
        protection.set(`${app}Archive`, extra)
      else protection.set(`${app}Audit`, extra)
    }

    const userDatabase = (name: string, files: DatabaseFile[]): Database => {
      const membership = protection.get(name)
      const isSecondary = membership?.role === "Secondary"
      const restoring = isSecondary && membership?.kind === "Log shipping"
      const full = isProduction
      const owner =
        index % 13 === 6
          ? `CORP\\${item.owner.split(" ")[0].toLowerCase()}`
          : "sa"
      return {
        instance: item.name,
        name,
        system: false,
        state: restoring ? "Restoring" : "Online",
        sizeGb: sizeOf(files),
        files,
        recoveryModel: full ? "Full" : "Simple",
        compatibility: compatibilityLevels[item.version] ?? 150,
        owner,
        encrypted,
        users: restoring
          ? []
          : buildUsers({
              database: name,
              app: app.toLowerCase(),
              appName: primaryItem.application,
              owner,
              logins,
              index,
              orphans: name === app ? orphans : 0,
              isMain: name === app,
            }),
        // Backups run on the primary.
        lastFullBackup: isSecondary ? null : ago(fullAgo),
        lastLogBackup: isSecondary || !full ? null : ago(logAgo),
        ha: membership && {
          kind: membership.kind,
          name: membership.name,
          role: membership.role,
        },
      }
    }

    const systemDatabase = (name: string, files: DatabaseFile[]): Database => ({
      instance: item.name,
      name,
      system: true,
      state: "Online",
      sizeGb: sizeOf(files),
      files,
      recoveryModel: name === "model" ? "Full" : "Simple",
      compatibility: compatibilityLevels[item.version] ?? 150,
      owner: "sa",
      // TempDB is encrypted when any database is.
      encrypted: name === "tempdb" && encrypted,
      users: systemUsers(name),
      lastFullBackup: name === "tempdb" ? null : ago(DAY / 2),
      lastLogBackup: null,
    })

    const appFiles = server.files.filter(({ database }) =>
      database.startsWith(appDatabase(item))
    )
    const filesFor = (suffix: string) =>
      appFiles
        .filter(({ database }) => database === `${appDatabase(item)}${suffix}`)
        .map((file) => ({ ...file, database: `${app}${suffix}` }))
    const tempdbFiles = server.files
      .filter(({ database }) => database.startsWith("tempdb"))
      .map((file) => ({ ...file, database: "tempdb" }))

    const databases: Database[] = [
      systemDatabase("master", smallFiles("master", server, 0.1)),
      systemDatabase("model", smallFiles("model", server, 0.1)),
      systemDatabase("msdb", smallFiles("msdb", server, 1.2)),
      systemDatabase("tempdb", tempdbFiles),
      userDatabase(app, filesFor("")),
      userDatabase(`${app}Archive`, filesFor("Archive")),
    ]
    // Log shipped audit databases, on both ends.
    for (const extra of more.filter(({ kind }) => kind === "Log shipping")) {
      const name = `${appDatabase(items[byName.get(extra.source.replicas[0].name)!])}Audit`
      protection.set(name, extra)
      databases.push(userDatabase(name, smallFiles(name, server, 40)))
    }
    for (const membership of ha) {
      membership.databases = databases
        .filter(({ ha: db }) => db?.name === membership.name)
        .map(({ name }) => name)
    }

    countDatabases(logins, databases)
    instances.push({
      id: item.name,
      server: item.name,
      name: DEFAULT_INSTANCE,
      isDefault: true,
      version: item.version,
      edition: item.edition,
      port: 1433,
      collation: "SQL_Latin1_General_CP1_CI_AS",
      serviceAccount,
      maxServerMemoryGb: server.sizing.memory.maxServerMemoryGb,
      ha: ha.map(
        ({ kind, name, role, state, databases, partners, source }) => ({
          kind,
          name,
          role,
          state,
          databases,
          partners,
          replicas: source.replicas,
          listener: source.listener,
          rpoMinutes: source.rpoMinutes,
          rtoMinutes: source.rtoMinutes,
          rpoTarget: source.rpoTarget,
          lastFailoverTest: source.lastFailoverTest,
        })
      ),
      haState: worst(ha.map(({ state }) => state)),
      databases,
      checks: server.checks,
      findings: server.findings,
      security: server.security,
      logins,
    })

    // Availability groups, from whichever replica is primary.
    for (const membership of ha) {
      if (membership.kind !== "Availability group") continue
      if (membership.role !== "Primary") continue
      const { source } = membership
      const tested = source.lastFailoverTest
      groups.set(source.name, {
        name: source.name,
        listener: source.listener,
        primary: item.name,
        replicas: source.replicas.map((replica) => ({
          ...replica,
          instance: instanceOf(replica.name),
        })),
        databases: membership.databases.map((name) => ({
          instance: item.name,
          name,
        })),
        state: source.state,
        rpoMinutes: source.rpoMinutes ?? 0,
        rtoMinutes: source.rtoMinutes ?? 0,
        rpoTarget: source.rpoTarget ?? 5,
        lastFailoverTest: tested,
        failovers: [
          ...(tested
            ? [
                {
                  at: tested,
                  from: source.replicas[0].name,
                  to: source.replicas[1].name,
                  reason: "Failover test" as const,
                },
                {
                  at: new Date(tested.getTime() + 2 * 60 * MINUTE),
                  from: source.replicas[1].name,
                  to: source.replicas[0].name,
                  reason: "Failover test" as const,
                },
              ]
            : []),
          ...(index % 3 === 0
            ? [
                {
                  at: ago(((index % 40) + 50) * DAY),
                  from: source.replicas[0].name,
                  to: source.replicas[1].name,
                  reason: "Patching" as const,
                },
              ]
            : []),
          // A group in trouble failed over on its own recently.
          ...(source.state !== "OK"
            ? [
                {
                  at: ago(((index % 5) + 2) * DAY + 3 * 60 * MINUTE),
                  from: source.replicas[0].name,
                  to: source.replicas[1].name,
                  reason: "Unplanned" as const,
                },
              ]
            : []),
        ].sort((a, b) => b.at.getTime() - a.at.getTime()),
      })
    }

    if (hasReporting(index)) {
      const id = `${item.name}\\REPORTING`
      const checks = securityChecks(item, index + 7)
      const reportAccount = `CORP\\svc-ssrs-${envCode(item)}`
      const reportLogins = buildLogins({
        checks,
        index: index + 7,
        app: "ssrs",
        appName: "Reporting",
        serviceAccount: reportAccount,
        agentAccount: "NT SERVICE\\SQLAgent$REPORTING",
      })
      const reportFiles = (name: string, gb: number) =>
        smallFiles(name, server, gb)
      const reportDatabase = (name: string, gb: number): Database => ({
        ...userDatabase(name, reportFiles(name, gb)),
        instance: id,
        recoveryModel: "Simple",
        lastLogBackup: null,
        users: buildUsers({
          database: name,
          app: "ssrs",
          appName: "Reporting",
          owner: "sa",
          logins: reportLogins,
          index: index + 7,
          orphans:
            name === "ReportServer"
              ? countFrom(checks, "No orphaned users")
              : 0,
          isMain: false,
        }),
        ha: undefined,
        state: "Online",
        lastFullBackup: ago(fullAgo),
      })
      const system = (name: string, gb: number) => ({
        ...systemDatabase(name, reportFiles(name, gb)),
        instance: id,
      })
      const reportDatabases = [
        system("master", 0.1),
        system("model", 0.1),
        system("msdb", 0.4),
        system("tempdb", 2),
        reportDatabase("ReportServer", 6 + (index % 4) * 3),
        reportDatabase("ReportServerTempDB", 1.5),
      ]
      countDatabases(reportLogins, reportDatabases)
      instances.push({
        id,
        server: item.name,
        name: "REPORTING",
        isDefault: false,
        version: item.version,
        edition: item.edition,
        port: 50100 + index,
        collation: "Latin1_General_CI_AS_KS_WS",
        serviceAccount: reportAccount,
        maxServerMemoryGb: 8,
        ha: [],
        haState: "OK",
        databases: reportDatabases,
        checks,
        findings: checks.filter(({ passed }) => !passed).length,
        security: securityState(checks),
        logins: reportLogins,
      })
    }
  })

  return { instances, availabilityGroups: [...groups.values()] }
}

let cache: Estate | undefined

// Only SQL Server is collected so far.
export function estate(platform: Platform): Estate | undefined {
  if (platform !== "SQL Server") return undefined
  return (cache ??= build())
}

export const findInstance = (platform: Platform, id: string) =>
  estate(platform)?.instances.find((instance) => instance.id === id)

export const instancesOn = (platform: Platform, server: string) =>
  estate(platform)?.instances.filter(
    (instance) => instance.server === server
  ) ?? []

export const findAvailabilityGroup = (platform: Platform, name: string) =>
  estate(platform)?.availabilityGroups.find((group) => group.name === name)

export const findDatabase = (
  platform: Platform,
  instance: string,
  name: string
) =>
  findInstance(platform, instance)?.databases.find(
    (database) => database.name === name
  )

// A server's health, when discovery has checked it.
export const findServerHealth = (platform: Platform, name: string) =>
  serverHealth(platform).find((server) => server.name === name)
