// Sample health checks for the platform mockups: storage, HA/DR, security
// and sizing, as the collectors would report them. All of it is made up.
import type { Platform } from "@/mocks/platforms"
import { inventory, type InventoryItem } from "@/mocks/inventory"
import { backupJobs } from "@/mocks/backups"
import { jobCountsByServer, type JobCounts } from "@/mocks/job-runs"
import { changes, type Change } from "@/mocks/team"
import {
  buildLicense,
  buildSizing,
  type License,
  type Sizing,
} from "@/mocks/sizing"

export type HealthState = "OK" | "Warning" | "Critical"

export type Drive = {
  path: string
  label: string
  sizeGb: number
  usedGb: number
  // Average over the last 30 days.
  growthGbPerDay: number
  state: HealthState
}

export type DatabaseFile = {
  database: string
  kind: "Data" | "Log"
  drive: string
  sizeGb: number
  // Space used inside the file.
  usedPct: number
}

// SQL Server's default file names, such as mastlog.ldf for master's log.
const systemFileNames: Record<string, { Data: string; Log: string }> = {
  master: { Data: "master.mdf", Log: "mastlog.ldf" },
  model: { Data: "model.mdf", Log: "modellog.ldf" },
  msdb: { Data: "MSDBData.mdf", Log: "MSDBLog.ldf" },
  tempdb: { Data: "tempdb.mdf", Log: "templog.ldf" },
}

// A file's full path: on Windows a folder on its drive, such as
// D:\MSSQL\Data\Sales.mdf; on Linux the mount itself, such as
// /var/opt/mssql/data/Sales.mdf. Several tempdb data files show the first.
export function filePathOf({ database, kind, drive }: DatabaseFile) {
  const name = database.replace(/ \(.*\)$/, "")
  const file =
    systemFileNames[name]?.[kind] ??
    (kind === "Data" ? `${name}.mdf` : `${name}_log.ldf`)
  if (drive.startsWith("/")) return `${drive}/${file}`
  const folder =
    name === "tempdb"
      ? "TempDB"
      : kind === "Data"
        ? "MSSQL\\Data"
        : "MSSQL\\Log"
  return `${drive}\\${folder}\\${file}`
}

export type SyncState =
  "Synchronized" | "Synchronizing" | "Not synchronizing" | "Restoring"

export type Replica = {
  name: string
  role: "Primary" | "Secondary"
  // Synchronous commit, asynchronous commit, or log shipping.
  mode: "Synchronous" | "Asynchronous" | "Log shipping"
  region: string
  state: SyncState
  // Log not yet sent to the replica, or not yet restored for log shipping.
  queueMb: number
}

export type HighAvailability = {
  kind: "Availability group" | "Log shipping" | "None"
  // The availability group's or log shipping pair's name.
  name: string
  role: "Primary" | "Secondary" | "None"
  listener?: string
  replicas: Replica[]
  // How much data a failover now could lose, and how long it would take.
  rpoMinutes?: number
  rtoMinutes?: number
  rpoTarget?: number
  lastFailoverTest?: Date
  state: HealthState
}

export type SecurityCheck = {
  check: string
  passed: boolean
  severity: "High" | "Medium" | "Low"
  detail: string
}

export type ServerHealth = {
  name: string
  // The worst of reachability, storage, HA/DR, security and jobs. Sizing
  // is a cost question, not an outage risk, so it stays out.
  status: HealthState
  // Whether the collectors can connect to it. When not, the other checks
  // are as of lastChecked, before it went quiet.
  reachable: boolean
  // Its position in the inventory, which seeds its usage charts.
  index: number
  environment: string
  version: string
  application: string
  owner: string
  criticality: string
  // The fullest drive's free space and when the first drive fills up.
  freePct: number
  daysToFull: number | null
  // Whether used space is growing, shrinking or holding over the last 30
  // days, and by how much a day across every drive.
  diskTrend: DiskTrend
  growthGbPerDay: number
  storage: HealthState
  drives: Drive[]
  files: DatabaseFile[]
  // Such as "AG primary", for the grid, and one line per group for a
  // tooltip.
  haSummary: string
  haDetail: string
  // The default instance's main availability group or log shipping, which
  // sizing and licensing go by.
  ha: HighAvailability
  // Any others it takes part in, such as a second availability group.
  moreHa: HighAvailability[]
  // Failed checks only; the dialog lists the passed ones too.
  findings: number
  security: HealthState
  checks: SecurityCheck[]
  // Across all its instances: failed is critical, overdue a warning.
  jobs: JobCounts
  jobState: HealthState
  backups: BackupHealth
  // Planned work: the server's own maintenance status, or a change from
  // the team's change calendar that's open now or later today.
  maintenance?: Maintenance
  // When each area's current problem was first seen.
  firstSeen: Record<HealthArea, Date>
  instanceType: string
  sizingVerdict: Sizing["verdict"]
  sizing: Sizing
  license: License
  lastChecked: Date
}

// The areas a server's health is judged on.
export type HealthArea =
  "reachable" | "disk" | "ha" | "security" | "jobs" | "backups"

export type BackupHealth = {
  // The latest good full or differential backup, and log backup. Logs
  // are null where the databases use the simple recovery model.
  lastData: Date | null
  lastLog: Date | null
  dataState: HealthState
  logState: HealthState
  state: HealthState
}

export type Maintenance = {
  // Whether the window is open now, which keeps it off the to-do list.
  active: boolean
  label: string
  change?: Change
}

const rank: Record<HealthState, number> = { OK: 0, Warning: 1, Critical: 2 }
export const healthRank = (state: HealthState) => rank[state]

const worst = (...states: HealthState[]) =>
  states.reduce((a, b) => (rank[b] > rank[a] ? b : a), "OK" as HealthState)

const DAY = 24 * 60 * 60 * 1000
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60000)

// Thresholds the team alerts on.
export const storageLimits = {
  warningFreePct: 15,
  criticalFreePct: 5,
  warningDays: 30,
  criticalDays: 7,
}

function driveState(freePct: number, days: number | null): HealthState {
  if (
    freePct < storageLimits.criticalFreePct ||
    (days !== null && days < storageLimits.criticalDays)
  )
    return "Critical"
  if (
    freePct < storageLimits.warningFreePct ||
    (days !== null && days < storageLimits.warningDays)
  )
    return "Warning"
  return "OK"
}

export type DiskTrend = "Up" | "Down" | "Stable"

// Growth under a tenth of a percent of the disk a day counts as stable.
function diskTrendOf(drives: Drive[]) {
  const size = drives.reduce((sum, { sizeGb }) => sum + sizeGb, 0)
  const growth =
    Math.round(
      drives.reduce((sum, { growthGbPerDay }) => sum + growthGbPerDay, 0) * 10
    ) / 10
  const share = growth / size
  const trend: DiskTrend =
    share > 0.001 ? "Up" : share < -0.0005 ? "Down" : "Stable"
  return { diskTrend: trend, growthGbPerDay: growth }
}

export const freePctOf = ({ sizeGb, usedGb }: Drive) =>
  Math.round(((sizeGb - usedGb) / sizeGb) * 100)

// The worst drive's problem in a few words, such as "D: 3% free" or
// "L: full in 5 days", or the fullest drive's free space when all is well.
export function diskSummary(drives: Drive[]): string {
  const rank = (drive: Drive) =>
    healthRank(drive.state) * 1000 - freePctOf(drive)
  const worstDrive = drives.reduce((a, b) => (rank(b) > rank(a) ? b : a))
  const free = freePctOf(worstDrive)
  const days = daysToFullOf(worstDrive)
  if (worstDrive.state === "OK") return `${free}% free`
  const lowOnSpace =
    free <
    (worstDrive.state === "Critical"
      ? storageLimits.criticalFreePct
      : storageLimits.warningFreePct)
  return lowOnSpace || days === null
    ? `${worstDrive.path} ${free}% free`
    : `${worstDrive.path} full in ${days === 1 ? "1 day" : `${days} days`}`
}

// Every drive, for a tooltip: "C: 45% free · D: 3% free, full in 2 days".
export const drivesDetail = (drives: Drive[]) =>
  drives
    .map((drive) => {
      const days = daysToFullOf(drive)
      return `${drive.path} ${freePctOf(drive)}% free${days !== null && days < 365 ? `, full in ${days} days` : ""}`
    })
    .join(" · ")

export function daysToFullOf({ sizeGb, usedGb, growthGbPerDay }: Drive) {
  return growthGbPerDay > 0
    ? Math.floor((sizeGb - usedGb) / growthGbPerDay)
    : null
}

// Drives that are filling up, by position in the platform's inventory:
// the share of the data drive in use.
const fullDrives: Record<number, number> = {
  3: 0.87,
  17: 0.88,
  21: 0.96,
  30: 0.86,
  45: 0.97,
  62: 0.89,
  88: 0.9,
  101: 0.86,
}
// Logs growing fast, such as from a stuck log backup.
const fastLogs = new Set([13, 57])
// Data shrinking after an archive purge.
const purged = new Set([5, 16, 27, 40, 74, 93])

function buildStorage(item: InventoryItem, index: number) {
  const isLinux = item.os.startsWith("Ubuntu") || item.os.startsWith("RHEL")
  const scale = Math.max(1, item.memoryGb / 32)
  // Some databases are small enough to fit in memory.
  const dataSize = Math.round(250 * scale * (index % 9 === 4 ? 0.12 : 1))
  const dataUsed = fullDrives[index] ?? 0.4 + ((index * 37) % 40) / 100
  const layout = [
    {
      path: isLinux ? "/" : "C:",
      label: "System",
      sizeGb: 120,
      used: 0.45 + (index % 5) / 20,
      growth: 0.02,
    },
    {
      path: isLinux ? "/var/opt/mssql/data" : "D:",
      label: "Data",
      sizeGb: dataSize,
      used: dataUsed,
      growth: purged.has(index)
        ? -dataSize * 0.004
        : // A third hold steady, unless they're filling up.
          dataSize * 0.0012 * ((index % 3) + (index in fullDrives ? 1 : 0)),
    },
    {
      path: isLinux ? "/var/opt/mssql/log" : "L:",
      label: "Logs",
      sizeGb: Math.round(dataSize / 4),
      used: fastLogs.has(index) ? 0.82 : 0.2 + (index % 7) / 20,
      growth: fastLogs.has(index) ? dataSize / 4 / 20 : 0.05,
    },
    {
      path: isLinux ? "/var/opt/mssql/tempdb" : "T:",
      label: "TempDB",
      sizeGb: Math.round(dataSize / 5),
      used: 0.3 + (index % 4) / 10,
      growth: 0,
    },
  ]
  const drives: Drive[] = layout.map(
    ({ path, label, sizeGb, used, growth }) => {
      const drive = {
        path,
        label,
        sizeGb,
        usedGb: Math.round(sizeGb * used),
        growthGbPerDay: Math.round(growth * 10) / 10,
        state: "OK" as HealthState,
      }
      return {
        ...drive,
        state: driveState(freePctOf(drive), daysToFullOf(drive)),
      }
    }
  )

  const [, data, log, tempdb] = drives
  const database = item.application.replace(/\s/g, "")
  const tempdbFiles = Math.min(item.cores, 8)
  const files: DatabaseFile[] = [
    {
      database,
      kind: "Data",
      drive: data.path,
      sizeGb: Math.round(data.usedGb * 0.7),
      usedPct: 80 + (index % 15),
    },
    {
      database,
      kind: "Log",
      drive: log.path,
      sizeGb: Math.round(log.usedGb * 0.8),
      usedPct: fastLogs.has(index) ? 97 : 10 + ((index * 7) % 40),
    },
    {
      database: `${database}Archive`,
      kind: "Data",
      drive: data.path,
      sizeGb: Math.round(data.usedGb * 0.25),
      usedPct: 95,
    },
    {
      database: `${database}Archive`,
      kind: "Log",
      drive: log.path,
      sizeGb: Math.round(log.usedGb * 0.1),
      usedPct: 5,
    },
    {
      // SQL Server's setup makes one tempdb data file per core, up to 8.
      database: tempdbFiles > 1 ? `tempdb (${tempdbFiles} files)` : "tempdb",
      kind: "Data",
      drive: tempdb.path,
      sizeGb: Math.round(tempdb.usedGb * 0.8),
      usedPct: 10 + (index % 5) * 5,
    },
    {
      database: "tempdb",
      kind: "Log",
      drive: tempdb.path,
      sizeGb: Math.round(tempdb.usedGb * 0.15),
      usedPct: 20,
    },
  ]
  const lowest = drives.reduce((a, b) => (freePctOf(b) < freePctOf(a) ? b : a))
  const days = drives
    .map(daysToFullOf)
    .filter((value): value is number => value !== null)
  return {
    drives,
    files,
    freePct: freePctOf(lowest),
    daysToFull: days.length ? Math.min(...days) : null,
    ...diskTrendOf(drives),
    storage: worst(...drives.map(({ state }) => state)),
  }
}

// Production servers pair up with one of the same edition: Enterprise ones
// in availability groups (every 16th server, with its secondary four places
// on), Standard ones by log shipping (every 16th from the 4th, with its
// secondary eight places on). The rest stand alone.
// Problems, by the primary's position.
const haProblems: Record<number, { state: SyncState; queueMb: number }> = {
  32: { state: "Synchronizing", queueMb: 1850 },
  64: { state: "Not synchronizing", queueMb: 14200 },
}
const shippingLag: Record<number, number> = { 35: 95, 67: 40 }

// Availability groups outside production: primary, then secondary.
const devAgs: [string, string][] = [["SQLDEV-007", "SQLDEV-015"]]

function buildHa(items: InventoryItem[], index: number): HighAvailability {
  const item = items[index]
  const none: HighAvailability = {
    kind: "None",
    name: "",
    role: "None",
    replicas: [],
    state: "OK",
  }
  // A development pair kept to rehearse failovers before production.
  const devPair = devAgs.find((pair) => pair.includes(item.name))
  if (devPair) {
    const [primaryName, secondaryName] = devPair
    const primary = items.find(({ name }) => name === primaryName)
    const secondary = items.find(({ name }) => name === secondaryName)
    if (primary && secondary) {
      const appCode = primary.application.replace(/\s/g, "").toUpperCase()
      return {
        kind: "Availability group",
        name: `AG-${appCode}-DEV`,
        role: item.name === primaryName ? "Primary" : "Secondary",
        listener: `${appCode.toLowerCase()}-dev.db.internal`,
        replicas: [
          {
            name: primary.name,
            role: "Primary",
            mode: "Synchronous",
            region: primary.region,
            state: "Synchronized",
            queueMb: 0,
          },
          {
            name: secondary.name,
            role: "Secondary",
            mode: "Synchronous",
            region: secondary.region,
            state: "Synchronized",
            queueMb: 0,
          },
          {
            name: `${primary.name}-DR`,
            role: "Secondary",
            mode: "Asynchronous",
            region: primary.region === "us-west-2" ? "us-east-1" : "us-west-2",
            state: "Synchronizing",
            queueMb: 18,
          },
        ],
        rpoMinutes: 0,
        rtoMinutes: 1,
        rpoTarget: 15,
        lastFailoverTest: new Date(Date.now() - 12 * DAY),
        state: "OK",
      }
    }
  }
  if (item.environment !== "Production") return none

  const position = index % 16
  const isAg = position === 0 || position === 4
  if (!isAg && position !== 3 && position !== 11) return none
  const gap = isAg ? 4 : 8
  const primaryIndex = position === 4 || position === 11 ? index - gap : index
  const secondaryIndex = primaryIndex + gap
  const primary = items[primaryIndex]
  const secondary = items[secondaryIndex]
  if (!secondary || secondary.environment !== "Production") return none

  const role = index === primaryIndex ? "Primary" : "Secondary"
  const appCode = primary.application.replace(/\s/g, "").toUpperCase()
  const drRegion = primary.region === "us-west-2" ? "us-east-1" : "us-west-2"
  // Months ago the last failover test ran.
  const tested = new Date(Date.now() - ((primaryIndex % 9) + 1) * 30 * DAY)

  if (isAg) {
    const problem = haProblems[primaryIndex]
    const replicas: Replica[] = [
      {
        name: primary.name,
        role: "Primary",
        mode: "Synchronous",
        region: primary.region,
        state: "Synchronized",
        queueMb: 0,
      },
      {
        name: secondary.name,
        role: "Secondary",
        mode: "Synchronous",
        region: secondary.region,
        state: problem?.state ?? "Synchronized",
        queueMb: problem?.queueMb ?? 0,
      },
      {
        name: `${primary.name}-DR`,
        role: "Secondary",
        mode: "Asynchronous",
        region: drRegion,
        state: "Synchronizing",
        queueMb: 12 + (primaryIndex % 5) * 9,
      },
    ]
    const state: HealthState = !problem
      ? "OK"
      : problem.state === "Not synchronizing"
        ? "Critical"
        : "Warning"
    return {
      kind: "Availability group",
      name: `AG-${appCode}-${String(primaryIndex + 1).padStart(2, "0")}`,
      role,
      listener: `${appCode.toLowerCase()}-${primaryIndex + 1}.db.internal`,
      replicas,
      rpoMinutes: problem ? Math.round(problem.queueMb / 120) : 0,
      rtoMinutes: problem ? 15 : 1,
      rpoTarget: 5,
      lastFailoverTest: tested,
      state,
    }
  }

  const lag = shippingLag[primaryIndex] ?? 10 + (primaryIndex % 3) * 5
  return {
    kind: "Log shipping",
    name: `${primary.name} → ${secondary.name}`,
    role,
    replicas: [
      {
        name: primary.name,
        role: "Primary",
        mode: "Log shipping",
        region: primary.region,
        state: "Synchronized",
        queueMb: 0,
      },
      {
        name: secondary.name,
        role: "Secondary",
        mode: "Log shipping",
        region: secondary.region,
        state: "Restoring",
        queueMb: Math.round(lag * 6.5),
      },
    ],
    rpoMinutes: lag,
    rtoMinutes: 30,
    rpoTarget: 30,
    lastFailoverTest: tested,
    state: lag > 60 ? "Critical" : lag > 30 ? "Warning" : "OK",
  }
}

// When Microsoft stops supporting each SQL Server version, and when paid
// Extended Security Updates (ESUs) end for the versions that have them.
// 2025's dates are estimates until Microsoft publishes them.
export const sqlLifecycle: Record<
  string,
  { supportEnds: Date; esuEnds?: Date }
> = {
  "2008 R2": { supportEnds: new Date(2019, 6, 9) },
  "2012": { supportEnds: new Date(2022, 6, 12), esuEnds: new Date(2025, 6, 8) },
  "2014": { supportEnds: new Date(2024, 6, 9), esuEnds: new Date(2027, 6, 12) },
  "2016": {
    supportEnds: new Date(2026, 6, 14),
    esuEnds: new Date(2029, 6, 10),
  },
  "2017": { supportEnds: new Date(2027, 9, 12) },
  "2019": { supportEnds: new Date(2030, 0, 8) },
  "2022": { supportEnds: new Date(2033, 0, 11) },
  "2025": { supportEnds: new Date(2036, 0, 8) },
}

const monthYear = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", year: "numeric" })

// Out of support is High once paid security updates have ended too, and Low
// in the year before support ends, as a heads-up.
function versionCheck(version: string): SecurityCheck {
  const lifecycle = sqlLifecycle[version]
  const check = "Supported version"
  if (!lifecycle)
    return { check, passed: true, severity: "Low", detail: "Not tracked." }
  const { supportEnds, esuEnds } = lifecycle
  const now = Date.now()
  if (supportEnds.getTime() < now) {
    const covered = esuEnds && esuEnds.getTime() > now
    return {
      check,
      passed: false,
      severity: covered ? "Medium" : "High",
      detail: covered
        ? `SQL Server ${version} support ended ${monthYear(supportEnds)}. Paid security updates run until ${monthYear(esuEnds)}.`
        : `SQL Server ${version} support ended ${monthYear(supportEnds)}, and it gets no security updates.`,
    }
  }
  const year = 365 * DAY
  if (supportEnds.getTime() - now < year)
    return {
      check,
      passed: false,
      severity: "Low",
      detail: `SQL Server ${version} support ends ${monthYear(supportEnds)}.`,
    }
  return {
    check,
    passed: true,
    severity: "Low",
    detail: `Supported until ${monthYear(supportEnds)}.`,
  }
}

export function securityChecks(
  item: InventoryItem,
  index: number
): SecurityCheck[] {
  const sysadmins = index % 15 === 6 ? 7 : 3 + (index % 3)
  const orphans = index % 10 === 4 ? 1 + (index % 3) : 0
  const cuBehind = index % 12 === 1 ? 2 + (index % 3) : 0
  // Enabled logins nobody has signed in with for 90 days, from the login
  // audit.
  const unused = index % 8 === 5 ? 1 + (index % 3) : 0
  const sensitive = item.compliance !== "None"
  const encrypted = !(sensitive && index % 11 === 5)
  return [
    versionCheck(item.version),
    {
      check: "Latest cumulative update",
      passed: cuBehind === 0,
      severity: "Medium",
      detail: cuBehind
        ? `${cuBehind} updates behind the latest.`
        : "On the latest update.",
    },
    {
      check: "Encryption at rest (TDE)",
      passed: encrypted,
      severity: sensitive ? "High" : "Low",
      detail: encrypted
        ? sensitive
          ? `On, as ${item.compliance} requires.`
          : "On."
        : `Off, but ${item.compliance} requires it.`,
    },
    {
      check: "sa login disabled",
      passed: index % 17 !== 2,
      severity: "Medium",
      detail: index % 17 === 2 ? "The sa login is enabled." : "Disabled.",
    },
    {
      check: "Sysadmin members",
      passed: sysadmins <= 5,
      severity: "Medium",
      detail:
        sysadmins > 5
          ? `${sysadmins} members; the standard is 5 or fewer.`
          : `${sysadmins} members.`,
    },
    {
      check: "Password policy on SQL logins",
      passed: index % 19 !== 7,
      severity: "Medium",
      detail:
        index % 19 === 7
          ? "2 SQL logins skip the password policy."
          : "Every SQL login follows it.",
    },
    {
      check: "No unused logins",
      passed: unused === 0,
      severity: "Low",
      detail: unused
        ? unused === 1
          ? "1 enabled login hasn't signed in for 90 days."
          : `${unused} enabled logins haven't signed in for 90 days.`
        : "Every enabled login signed in within 90 days.",
    },
    {
      check: "No orphaned users",
      passed: orphans === 0,
      severity: "Low",
      detail: orphans
        ? orphans === 1
          ? "1 database user has no login."
          : `${orphans} database users have no login.`
        : "None found.",
    },
  ]
}

export function securityState(checks: SecurityCheck[]): HealthState {
  const failed = checks.filter(({ passed }) => !passed)
  if (failed.some(({ severity }) => severity === "High")) return "Critical"
  // Low findings show in the grid but don't make the server unhealthy.
  return failed.some(({ severity }) => severity === "Medium") ? "Warning" : "OK"
}

const haSummaries = {
  "Availability group": "AG",
  "Log shipping": "Log shipping",
} as const

// Every 32nd availability group's primary also hosts a second, smaller
// group for its archive database, and log ships an audit database to the
// log shipping primary three places on. So some servers take part in
// several groups and methods at once, as discovery can find.
function moreHaFor(items: InventoryItem[], index: number): HighAvailability[] {
  const isMain = (at: number) => {
    const ha = at >= 0 && at < items.length ? buildHa(items, at) : undefined
    return ha?.kind === "Availability group" && ha.role === "Primary"
  }
  const owner = [index, index - 4, index - 3].find(
    (at) => at % 32 === 0 && isMain(at)
  )
  if (owner === undefined) return []
  const primary = items[owner]
  const secondary = items[owner + 4]
  const target = items[owner + 3]
  const appCode = primary.application.replace(/\s/g, "").toUpperCase()
  const replica = (
    name: string,
    role: Replica["role"],
    mode: Replica["mode"],
    region: string,
    state: SyncState
  ): Replica => ({ name, role, mode, region, state, queueMb: 0 })
  const archive: HighAvailability = {
    kind: "Availability group",
    name: `AG-${appCode}-ARCH-${String(owner + 1).padStart(2, "0")}`,
    role: index === owner ? "Primary" : "Secondary",
    listener: `${appCode.toLowerCase()}-arch-${owner + 1}.db.internal`,
    replicas: [
      replica(
        primary.name,
        "Primary",
        "Synchronous",
        primary.region,
        "Synchronized"
      ),
      replica(
        secondary.name,
        "Secondary",
        "Synchronous",
        secondary.region,
        "Synchronized"
      ),
    ],
    rpoMinutes: 0,
    rtoMinutes: 1,
    rpoTarget: 5,
    lastFailoverTest: new Date(Date.now() - 45 * DAY),
    state: "OK",
  }
  const shipping: HighAvailability = {
    kind: "Log shipping",
    name: `${primary.name} → ${target.name}`,
    role: index === owner ? "Primary" : "Secondary",
    replicas: [
      replica(
        primary.name,
        "Primary",
        "Log shipping",
        primary.region,
        "Synchronized"
      ),
      {
        ...replica(
          target.name,
          "Secondary",
          "Log shipping",
          target.region,
          "Restoring"
        ),
        queueMb: 90,
      },
    ],
    rpoMinutes: 15,
    rtoMinutes: 30,
    rpoTarget: 30,
    lastFailoverTest: new Date(Date.now() - 120 * DAY),
    state: "OK",
  }
  if (index === owner) return [archive, shipping]
  if (index === owner + 4) return [archive]
  return [shipping]
}

// Such as "AG primary", or "2 AGs · Log shipping" for several.
function summarizeHa(all: HighAvailability[]) {
  const active = all.filter(({ kind }) => kind !== "None")
  if (active.length === 0) return "None"
  if (active.length === 1) {
    const [only] = active
    return `${haSummaries[only.kind as keyof typeof haSummaries]} ${only.role.toLowerCase()}`
  }
  const count = (kind: keyof typeof haSummaries) =>
    active.filter((ha) => ha.kind === kind).length
  const plurals = {
    "Availability group": "AGs",
    "Log shipping": "log shipping pairs",
  }
  return (["Availability group", "Log shipping"] as const)
    .filter((kind) => count(kind) > 0)
    .map((kind) =>
      count(kind) > 1 ? `${count(kind)} ${plurals[kind]}` : haSummaries[kind]
    )
    .join(" · ")
}

// One line per group: "AG-BILLING-01: AG primary, synchronized".
const haDetailOf = (all: HighAvailability[]) =>
  all
    .filter(({ kind }) => kind !== "None")
    .map(
      ({ name, kind, role, state }) =>
        `${name}: ${haSummaries[kind as keyof typeof haSummaries]} ${role.toLowerCase()}, ${state === "OK" ? "healthy" : state.toLowerCase()}`
    )
    .join("\n")

const HOUR = 60 * 60 * 1000
const hoursSince = (date: Date | null) =>
  date ? (Date.now() - date.getTime()) / HOUR : Infinity

// Backup targets: a full or differential every day, and logs every 15
// minutes outside Development.
export const backupLimits = {
  dataWarningHours: 26,
  dataCriticalHours: 50,
  logWarningMinutes: 30,
  logCriticalMinutes: 120,
}

function backupHealth(platform: Platform, server: string): BackupHealth {
  const jobs = backupJobs[platform].filter(
    ({ instance }) => instance.split("\\")[0] === server
  )
  const latest = (tasks: string[]) => {
    const matching = jobs.filter(({ task }) => tasks.includes(task))
    if (matching.length === 0) return { last: null, failing: false }
    return {
      last: new Date(
        Math.max(...matching.map(({ lastSuccess }) => lastSuccess.getTime()))
      ),
      failing: matching.some(({ status }) =>
        ["Failed", "Overdue"].includes(status)
      ),
    }
  }
  const data = latest(["Full", "Differential"])
  const log = latest(["Log"])
  const dataHours = hoursSince(data.last)
  const dataState: HealthState =
    dataHours > backupLimits.dataCriticalHours
      ? "Critical"
      : dataHours > backupLimits.dataWarningHours || data.failing
        ? "Warning"
        : "OK"
  const logMinutes = hoursSince(log.last) * 60
  const logState: HealthState =
    log.last === null && !log.failing
      ? "OK"
      : logMinutes > backupLimits.logCriticalMinutes
        ? "Critical"
        : logMinutes > backupLimits.logWarningMinutes || log.failing
          ? "Warning"
          : "OK"
  return {
    lastData: data.last,
    lastLog: log.last,
    dataState,
    logState,
    state: worst(dataState, logState),
  }
}

// Whether a change calendar target, such as "SQLPRD-014" or "SQLUAT-003
// to 009", covers a server.
function targets(target: string, server: string) {
  if (target === server) return true
  const range = target.match(/^([A-Z]+-)(\d+) to (\d+)$/)
  if (!range || !server.startsWith(range[1])) return false
  const number = Number(server.slice(range[1].length))
  return number >= Number(range[2]) && number <= Number(range[3])
}

function maintenanceOf(item: InventoryItem): Maintenance | undefined {
  if (item.status === "Maintenance")
    return { active: true, label: "In maintenance" }
  const now = new Date()
  const endOfDay = new Date(now)
  endOfDay.setHours(23, 59, 59, 999)
  const change = changes.find(
    ({ target, start, end }) =>
      targets(target, item.name) && end > now && start <= endOfDay
  )
  if (!change) return undefined
  const active = change.start <= now
  const time = change.start.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: change.start.getMinutes() ? "2-digit" : undefined,
  })
  return {
    active,
    label: active
      ? `${change.number} in progress`
      : `${change.number} at ${time}`,
    change,
  }
}

const areas: HealthArea[] = [
  "reachable",
  "disk",
  "ha",
  "security",
  "jobs",
  "backups",
]

// Made up: some problems are hours old, most days or weeks.
function firstSeenOf(index: number) {
  return Object.fromEntries(
    areas.map((area, position) => {
      const hours = ((index * 37 + position * 53) % 23) ** 2 + 2
      return [area, new Date(Date.now() - hours * HOUR)]
    })
  ) as Record<HealthArea, Date>
}

function build(platform: Platform): ServerHealth[] {
  const items = inventory[platform]
  return items.map((item, index) => {
    const storage = buildStorage(item, index)
    const ha = buildHa(items, index)
    const moreHa = moreHaFor(items, index)
    const checks = securityChecks(item, index)
    const security = securityState(checks)
    const license = buildLicense(item, index, ha)
    // A secondary is sized by its primary's usage.
    const basis =
      ha.role === "Secondary"
        ? items.findIndex(({ name }) => name === ha.replicas[0].name)
        : index
    const dataGb = storage.files
      .filter(
        ({ database, kind }) =>
          kind === "Data" && !database.startsWith("tempdb")
      )
      .reduce((sum, { sizeGb, usedPct }) => sum + (sizeGb * usedPct) / 100, 0)
    const sizing = buildSizing(item, basis, license, ha, dataGb)
    const jobs = jobCountsByServer(platform).get(item.name) ?? {
      total: 0,
      failed: 0,
      overdue: 0,
    }
    const reachable = item.status !== "Down"
    const backups = backupHealth(platform, item.name)
    const jobState: HealthState =
      jobs.failed > 0 ? "Critical" : jobs.overdue > 0 ? "Warning" : "OK"
    return {
      name: item.name,
      index,
      environment: item.environment,
      version: item.version,
      application: item.application,
      owner: item.owner,
      criticality: item.criticality,
      ...storage,
      ha,
      moreHa,
      haSummary: summarizeHa([ha, ...moreHa]),
      haDetail: haDetailOf([ha, ...moreHa]),
      checks,
      findings: checks.filter(({ passed }) => !passed).length,
      security,
      instanceType: item.instanceType,
      sizingVerdict: sizing.verdict,
      sizing,
      license,
      jobs,
      jobState,
      backups,
      maintenance: maintenanceOf(item),
      firstSeen: firstSeenOf(index),
      reachable,
      status: worst(
        reachable ? "OK" : "Critical",
        storage.storage,
        ha.state,
        security,
        jobState,
        backups.state
      ),
      // A down server hasn't answered since it went down.
      lastChecked: minutesAgo(reachable ? 2 + (index % 13) : 190),
    }
  })
}

const cache = new Map<Platform, ServerHealth[]>()

export function serverHealth(platform: Platform) {
  if (!cache.has(platform)) cache.set(platform, build(platform))
  return cache.get(platform)!
}
