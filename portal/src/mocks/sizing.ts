// Sample instance sizing and licensing for the platform mockups, from 90
// days of CloudWatch and DOME's own SQL Server counters. All of it is made up.
import { plural } from "@/lib/format"
import type { HealthState, HighAvailability } from "@/mocks/health"
import type { InventoryItem } from "@/mocks/inventory"
import {
  instanceFamilies,
  instanceType,
  licensedCores,
  licenseMonthly,
  MIN_CORES,
  standardLimits,
  usageOperation,
  usageOperationFor,
  editionRank,
  type InstanceType,
  type LicenseModel,
  type UsageOperation,
} from "@/mocks/pricing"

export const SIZING_DAYS = 90

export type SizingVerdict = "Under-sized" | "Over-sized" | "Right-sized"

export type Usage = {
  // Daily busiest-5% CPU, as a share of the instance's vCPUs.
  cpuP95: number
  cpuPeak: number
  // Disk throughput in the busiest 5%, as a share of the instance's limit.
  ebsP95: number
}

// What SQL Server does with its memory, and the counters that show whether
// it's enough. Sizes in GB.
export type MemoryUse = {
  physicalGb: number
  // What Windows and other processes need, so SQL Server leaves it alone.
  osReserveGb: number
  // The max server memory setting; null when it was never set, so SQL
  // Server can take nearly everything.
  maxServerMemoryGb: number | null
  recommendedMaxGb: number
  // Where SQL Server's memory goes, at its busiest.
  bufferPoolGb: number
  planCacheGb: number
  // Memory granted to queries for sorts and joins.
  grantsGb: number
  // Locks, connections, columnstore and the rest.
  otherGb: number
  // Data in all databases. When it fits in the buffer pool, more memory
  // won't help.
  dataGb: number
  // How long data stays in memory at its low point, in seconds, and the
  // target: 300 seconds for every 4 GB of buffer pool.
  pleLow: number
  pleTarget: number
  // Busiest 5%, per second: pages written out to make room, and times
  // SQL Server had to wait for a free page.
  lazyWrites: number
  freeListStalls: number
  // Queries that waited for memory to run, at the worst moment.
  grantsPending: number
  // The least memory Windows had free, in MB.
  osAvailableMb: number
  // The estimate of what SQL Server needs, and the instance memory that
  // gives it that after the OS reserve.
  neededGb: number
  neededPhysicalGb: number
}

export type MemoryCheck = { check: string; passed: boolean; detail: string }

export type Sizing = {
  verdict: SizingVerdict
  state: HealthState
  usage: Usage
  memory: MemoryUse
  memoryChecks: MemoryCheck[]
  current: InstanceType
  // Unset when the current type is right.
  suggested?: InstanceType
  // AWS's Optimize CPUs: fewer active vCPUs, which cuts licenses you bring
  // while keeping the memory.
  activeVcpus?: number
  reasons: string[]
  // EC2 and SQL Server license, a month.
  monthlyNow: number
  monthlySuggested: number
}

export type License = {
  edition: string
  model: LicenseModel
  cores: number
  monthly: number
  // A secondary nobody reads from, which Software Assurance covers.
  passive: boolean
  // Features this server uses that only Enterprise has.
  enterpriseFeatures: string[]
  // What AWS bills the instance for, and the SQL Server edition in it.
  usageOperation: UsageOperation
  billedEdition?: string
  // Whether the billed edition matches the installed one: higher means
  // paying for more than runs, lower means running more than is paid for.
  billing: "Matches" | "Overpaying" | "Under-licensed"
}

export const sizingLimits = {
  // CPU the suggested size should run at in the busiest 5%, and at peak.
  cpuTarget: 60,
  cpuPeakTarget: 95,
  cpuHigh: 80,
  cpuCritical: 90,
  ebsTarget: 75,
  ebsHigh: 85,
  ebsCritical: 95,
  lazyWrites: 20,
  freeListStalls: 2,
  osAvailableMb: 1024,
}

// Windows' share of memory: 1 GB, plus 1 GB per 4 GB from 4 to 16 GB, plus
// 1 GB per 8 GB above 16 GB.
export function osReserve(physicalGb: number) {
  return Math.round(
    1 +
      Math.min(Math.max(physicalGb - 4, 0), 12) / 4 +
      Math.max(physicalGb - 16, 0) / 8
  )
}

const sqlCapacity = (physicalGb: number) => physicalGb - osReserve(physicalGb)

// Problems by position in the platform's inventory.
const cpuBound: Record<number, number> = { 13: 93, 30: 84 }
// How far short of memory: the page life expectancy as a share of target.
const memoryShort: Record<number, "severe" | "moderate"> = {
  57: "severe",
  88: "moderate",
  45: "moderate",
}
const diskCapped: Record<number, number> = { 113: 97, 2: 88 }
// Quiet servers, with CPU and memory to spare.
const isQuiet = (index: number) => index % 7 === 3 || index % 11 === 8
const maxMemoryUnset = (index: number) => index % 23 === 5
const maxMemoryTooHigh = (index: number) => index % 29 === 7

function usageFor(index: number): Usage {
  const wobble = (index * 37) % 20
  const usage: Usage = isQuiet(index)
    ? {
        cpuP95: 6 + (index % 9),
        cpuPeak: 28 + (index % 15),
        ebsP95: 10 + (index % 12),
      }
    : {
        cpuP95: 32 + wobble * 2,
        cpuPeak: 70 + (index % 25),
        ebsP95: 30 + ((index * 13) % 40),
      }
  if (cpuBound[index]) {
    usage.cpuP95 = cpuBound[index]
    usage.cpuPeak = 100
  }
  if (diskCapped[index]) usage.ebsP95 = diskCapped[index]
  return usage
}

const round = (value: number) => Math.round(value * 10) / 10

function memoryFor(
  item: InventoryItem,
  index: number,
  physicalGb: number,
  dataGb: number
): MemoryUse {
  const osReserveGb = osReserve(physicalGb)
  const recommendedMaxGb = physicalGb - osReserveGb
  const maxServerMemoryGb = maxMemoryUnset(index)
    ? null
    : maxMemoryTooHigh(index)
      ? physicalGb - 1
      : recommendedMaxGb
  // Unset, SQL Server stops just short of everything.
  const sqlGb = maxServerMemoryGb ?? physicalGb - 0.5
  const short = memoryShort[index]

  const planCacheGb = round(sqlGb * (0.04 + (index % 4) / 100))
  const grantsGb = round(sqlGb * (short ? 0.12 : 0.04 + (index % 5) / 100))
  const otherGb = round(sqlGb * 0.05)
  let bufferPoolGb = sqlGb - planCacheGb - grantsGb - otherGb
  if (item.edition === "Standard")
    bufferPoolGb = Math.min(bufferPoolGb, standardLimits.memoryGb)
  // The buffer pool only grows as far as the data it reads.
  bufferPoolGb = round(Math.min(bufferPoolGb, dataGb * 1.02))
  const fits = dataGb * 1.02 <= bufferPoolGb + 0.1

  const pleTarget = Math.max(300, Math.round((bufferPoolGb / 4) * 300))
  const pleShare = short
    ? short === "severe"
      ? 0.15
      : 0.6
    : fits || isQuiet(index)
      ? 12 + (index % 18)
      : 2 + (index % 5)
  const pressure = {
    severe: { lazyWrites: 140, freeListStalls: 9, grantsPending: 6 },
    moderate: { lazyWrites: 35, freeListStalls: 1, grantsPending: 1 },
  }
  const { lazyWrites, freeListStalls, grantsPending } = short
    ? pressure[short]
    : {
        lazyWrites: fits || isQuiet(index) ? 0 : 2 + (index % 7),
        freeListStalls: 0,
        grantsPending: 0,
      }

  return {
    physicalGb,
    osReserveGb,
    maxServerMemoryGb,
    recommendedMaxGb,
    bufferPoolGb,
    planCacheGb,
    grantsGb,
    otherGb,
    dataGb: round(dataGb),
    pleLow: Math.round(pleTarget * pleShare),
    pleTarget,
    lazyWrites,
    freeListStalls,
    grantsPending,
    osAvailableMb:
      maxServerMemoryGb === null
        ? 310
        : maxServerMemoryGb > recommendedMaxGb
          ? 640
          : 1800 + (index % 9) * 250,
    neededGb: 0,
    neededPhysicalGb: 0,
  }
}

// How much memory SQL Server needs, from what it uses now and how it copes.
function estimateNeed(memory: MemoryUse, edition: string) {
  const fits = memory.dataGb * 1.02 <= memory.bufferPoolGb + 0.1
  const pleShare = memory.pleLow / memory.pleTarget
  const notes: string[] = []
  let bufferPool = memory.bufferPoolGb
  const pressure =
    pleShare < 1 ||
    memory.lazyWrites > sizingLimits.lazyWrites ||
    memory.freeListStalls > sizingLimits.freeListStalls ||
    memory.grantsPending > 0

  if (fits) {
    // All the data plus 20% for growth; more memory would sit empty.
    bufferPool = memory.dataGb * 1.2
    notes.push(
      `All ${memory.dataGb} GB of data fits in memory, so SQL Server needs room for that and growth, not more.`
    )
  } else if (pressure) {
    // Further below target, the more it needs, up to holding all the data.
    bufferPool = Math.min(
      memory.dataGb * 1.1,
      memory.bufferPoolGb * (pleShare < 0.5 ? 2 : 1.5)
    )
    notes.push(
      `Data stays in memory as little as ${memory.pleLow.toLocaleString()} seconds against a target of ${memory.pleTarget.toLocaleString()} for a ${memory.bufferPoolGb} GB buffer pool, and SQL Server writes out ${memory.lazyWrites} pages a second to make room.`
    )
  } else if (pleShare > 10 && memory.lazyWrites < 1) {
    // Data stays for hours: a smaller buffer pool still holds the busy part.
    bufferPool = memory.bufferPoolGb * 0.5
    notes.push(
      `Data stays in memory ${Math.round(memory.pleLow / 3600)} hours or more, so half the buffer pool would still hold the data in use.`
    )
  }
  if (edition === "Standard" && bufferPool > standardLimits.memoryGb) {
    bufferPool = standardLimits.memoryGb
    notes.push(
      `Standard edition caps the buffer pool at ${standardLimits.memoryGb} GB, so memory past that is wasted.`
    )
  }
  if (memory.grantsPending > 0)
    notes.push(
      `Up to ${plural(memory.grantsPending, "query", "queries")} at once waited for memory to run.`
    )

  const grants = memory.grantsGb * (memory.grantsPending > 0 ? 1.5 : 1)
  const neededGb = round(
    bufferPool + memory.planCacheGb + grants + memory.otherGb
  )
  // The smallest memory size that leaves SQL Server that much.
  let neededPhysicalGb = Math.ceil(neededGb)
  while (sqlCapacity(neededPhysicalGb) < neededGb) neededPhysicalGb++
  return { neededGb, neededPhysicalGb, notes, pressure }
}

function memoryChecks(memory: MemoryUse): MemoryCheck[] {
  const setting = memory.maxServerMemoryGb
  return [
    {
      check: "Page life expectancy",
      passed: memory.pleLow >= memory.pleTarget,
      detail: `Low point ${memory.pleLow.toLocaleString()} s; target ${memory.pleTarget.toLocaleString()} s (300 s per 4 GB of buffer pool).`,
    },
    {
      check: "Lazy writes",
      passed: memory.lazyWrites <= sizingLimits.lazyWrites,
      detail: `${memory.lazyWrites} a second in the busiest 5%; under ${sizingLimits.lazyWrites} is healthy.`,
    },
    {
      check: "Free list stalls",
      passed: memory.freeListStalls <= sizingLimits.freeListStalls,
      detail: `${memory.freeListStalls} a second in the busiest 5%; should be near 0.`,
    },
    {
      check: "Memory grants pending",
      passed: memory.grantsPending === 0,
      detail:
        memory.grantsPending === 0
          ? "No query waited for memory."
          : `Up to ${plural(memory.grantsPending, "query", "queries")} waited at once.`,
    },
    {
      check: "Max server memory",
      passed: setting !== null && setting <= memory.recommendedMaxGb,
      detail:
        setting === null
          ? `Not set, so SQL Server can starve Windows. Set it to ${memory.recommendedMaxGb} GB.`
          : setting > memory.recommendedMaxGb
            ? `${setting} GB leaves Windows too little. Set it to ${memory.recommendedMaxGb} GB.`
            : `${setting} GB, leaving ${memory.osReserveGb} GB for Windows.`,
    },
    {
      check: "Free memory for Windows",
      passed: memory.osAvailableMb >= sizingLimits.osAvailableMb,
      detail: `${memory.osAvailableMb.toLocaleString()} MB at the lowest; under ${sizingLimits.osAvailableMb.toLocaleString()} MB risks paging.`,
    },
  ]
}

// Billing codes that don't match what's installed, by position in the
// platform's inventory: images launched from the wrong AMI.
const billingOverrides: Record<number, string> = {
  9: "RunInstances:0102",
  26: "RunInstances:0006",
  43: "RunInstances:0102",
  16: "RunInstances:0006",
  76: "RunInstances:0006",
}

export function buildLicense(
  item: InventoryItem,
  index: number,
  ha: HighAvailability
): License {
  const os = item.os.startsWith("Windows") ? "Windows" : "Linux"
  const paid = item.edition !== "Developer"
  // Some paid servers use licenses the company owns.
  const ownLicense =
    paid &&
    ((item.edition === "Enterprise" && index % 3 === 0) ||
      (item.edition === "Standard" && index % 5 === 0))
  const expected = usageOperationFor(
    os,
    paid && !ownLicense
      ? (item.edition as UsageOperation["sqlEdition"])
      : undefined
  )
  const operation = usageOperation(billingOverrides[index] ?? expected.code)
  const billedEdition = operation.sqlEdition
  // What AWS bills decides how the license is paid for.
  const model: LicenseModel = billedEdition
    ? "License included"
    : "Bring your own"
  const billing: License["billing"] = !billedEdition
    ? "Matches"
    : editionRank[billedEdition] > editionRank[item.edition]
      ? "Overpaying"
      : editionRank[billedEdition] < editionRank[item.edition]
        ? "Under-licensed"
        : "Matches"

  const cores = licensedCores(item.edition, item.cores)
  const passive = ha.role === "Secondary"
  // Software Assurance covers a passive secondary; AWS bills license
  // included either way.
  const freeWithSa = passive && model === "Bring your own"
  const monthly = billedEdition
    ? licenseMonthly(model, billedEdition, Math.max(MIN_CORES, item.cores))
    : freeWithSa || !paid
      ? 0
      : licenseMonthly(model, item.edition, cores)
  // A third replica and readable secondaries need Enterprise.
  const enterpriseFeatures =
    item.edition !== "Enterprise"
      ? []
      : [
          ha.kind === "Availability group" && "Availability group, 3 replicas",
          item.memoryGb > standardLimits.memoryGb &&
            `${item.memoryGb} GB of memory`,
          index % 6 === 4 && "Online index rebuilds",
          index % 10 === 8 && "Resource Governor",
        ].filter((feature): feature is string => Boolean(feature))
  return {
    edition: item.edition,
    model,
    cores,
    monthly,
    passive,
    enterpriseFeatures,
    usageOperation: operation,
    billedEdition,
    billing,
  }
}

// `basis` is the position whose usage decides the size: the primary's, for
// a secondary, so both replicas stay the same size. `dataGb` is the data in
// the server's databases.
export function buildSizing(
  item: InventoryItem,
  basis: number,
  license: License,
  ha: HighAvailability,
  dataGb: number
): Sizing {
  const current = instanceType(item.instanceType)!
  const usage = usageFor(basis)
  const memory = memoryFor(item, basis, current.memoryGb, dataGb)
  const need = estimateNeed(memory, license.edition)
  memory.neededGb = need.neededGb
  memory.neededPhysicalGb = need.neededPhysicalGb
  const checks = memoryChecks(memory)

  // Short when the busiest 5% runs past the busy line. Either way, a new
  // size gets enough vCPUs to run at the target, and under it at peak.
  const cpuShort = usage.cpuP95 > sizingLimits.cpuHigh
  let neededVcpus = Math.max(
    MIN_CORES,
    Math.ceil((current.vcpus * usage.cpuP95) / sizingLimits.cpuTarget),
    Math.ceil((current.vcpus * usage.cpuPeak) / sizingLimits.cpuPeakTarget)
  )
  if (!cpuShort) neededVcpus = Math.min(neededVcpus, current.vcpus)
  // Standard edition uses no more than its core limit.
  if (license.edition === "Standard")
    neededVcpus = Math.min(neededVcpus, standardLimits.cores)
  const diskShort = usage.ebsP95 > sizingLimits.ebsHigh
  const neededEbs = diskShort
    ? (current.ebsMBps * usage.ebsP95) / sizingLimits.ebsTarget
    : Math.min(
        current.ebsMBps,
        (current.ebsMBps * usage.ebsP95) / sizingLimits.ebsTarget
      )

  const freeWithSa = license.passive && license.model === "Bring your own"
  const cost = (type: InstanceType, vcpus = type.vcpus) =>
    type.monthly +
    (freeWithSa
      ? 0
      : licenseMonthly(
          license.model,
          license.billedEdition ?? license.edition,
          // AWS bills license included on every vCPU, even Developer's.
          license.billedEdition
            ? Math.max(MIN_CORES, vcpus)
            : licensedCores(license.edition, vcpus)
        ))
  // Optimize CPUs only cuts licenses you bring: AWS bills license included
  // on the instance's full vCPU count.
  const canTrimCpus =
    license.model === "Bring your own" && license.edition !== "Developer"

  // The cheapest instance that covers CPU, memory and disk.
  const options = Object.values(instanceFamilies)
    .flat()
    .filter(
      (type) =>
        type.vcpus >= neededVcpus &&
        sqlCapacity(type.memoryGb) >= need.neededGb &&
        type.ebsMBps >= neededEbs
    )
    .map((type) => {
      // An even number of cores, two vCPUs each, as instances offer.
      const active = canTrimCpus
        ? Math.min(
            type.vcpus,
            Math.max(MIN_CORES, Math.ceil(neededVcpus / 4) * 4)
          )
        : type.vcpus
      return { type, active, monthly: cost(type, active) }
    })
    .sort((a, b) => a.monthly - b.monthly)
  const largest = instanceFamilies.r6i.at(-1)!
  const best = options[0] ?? {
    type: largest,
    active: largest.vcpus,
    monthly: cost(largest),
  }

  // Only counters showing pressure make it short; room for growth alone
  // doesn't.
  const memoryShort =
    need.pressure && need.neededGb > sqlCapacity(current.memoryGb)
  const under = cpuShort || memoryShort || diskShort
  const monthlyNow = cost(current)
  // Worth changing only for a saving of 10% or more.
  const over = !under && best.monthly < monthlyNow * 0.9

  const reasons: string[] = []
  if (cpuShort || usage.cpuP95 < sizingLimits.cpuTarget / 3)
    reasons.push(
      `In the busiest 5% of the last ${SIZING_DAYS} days, CPU was at ${usage.cpuP95}% (peak ${usage.cpuPeak}%), so it needs ${neededVcpus} vCPUs to run at ${sizingLimits.cpuTarget}%.`
    )
  reasons.push(...need.notes)
  reasons.push(
    `SQL Server needs about ${need.neededGb} GB, which takes a ${need.neededPhysicalGb} GB instance after ${osReserve(need.neededPhysicalGb)} GB for Windows. This one has ${current.memoryGb} GB.`
  )
  if (diskShort)
    reasons.push(
      `Disks ran at ${usage.ebsP95}% of the instance's ${current.ebsMBps} MB/s limit. Faster disks won't help; a bigger instance will.`
    )
  const settingWrong = !checks.find(
    ({ check }) => check === "Max server memory"
  )!.passed
  if (settingWrong)
    reasons.push(
      `Set max server memory to ${memory.recommendedMaxGb} GB, whatever the size.`
    )
  if ((under || over) && ha.kind !== "None")
    reasons.push(
      ha.role === "Secondary"
        ? "Sized to match its primary, so a failover doesn't slow things down."
        : "Resize the secondary too, so they stay the same."
    )

  const critical =
    usage.cpuP95 >= sizingLimits.cpuCritical ||
    memory.pleLow < memory.pleTarget * 0.5 ||
    memory.grantsPending > 2 ||
    usage.ebsP95 >= sizingLimits.ebsCritical
  const state: HealthState = under
    ? critical
      ? "Critical"
      : "Warning"
    : over || settingWrong
      ? "Warning"
      : "OK"

  const change = under || over
  const sameType = best.type.name === current.name
  return {
    verdict: under ? "Under-sized" : over ? "Over-sized" : "Right-sized",
    state,
    usage,
    memory,
    memoryChecks: checks,
    current,
    suggested: change && !sameType ? best.type : undefined,
    activeVcpus:
      change && best.active < best.type.vcpus ? best.active : undefined,
    reasons,
    monthlyNow,
    monthlySuggested: change ? best.monthly : monthlyNow,
  }
}

// A repeatable random number from 0 to 1 for a seed.
function random(seed: number) {
  let t = (seed + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export type UsagePoint = { date: Date; value: number }

// One value a day for the last 90 days, built around the summary numbers:
// quieter at weekends, with the worst day landing on the low or peak value.
export function usageSeries(
  { usage, memory }: Pick<Sizing, "usage" | "memory">,
  metric: "cpu" | "ple" | "ebs" | "lazy",
  seed: number
): UsagePoint[] {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const worstDay = 20 + (seed % 60)
  return Array.from({ length: SIZING_DAYS }, (_, day) => {
    const date = new Date(today)
    date.setDate(today.getDate() - (SIZING_DAYS - 1 - day))
    const weekend = date.getDay() === 0 || date.getDay() === 6
    const noise = random(seed * 1000 + day + metric.length * 97)
    let value: number
    if (metric === "ple") {
      // Higher is better, so weekends run higher.
      value =
        day === worstDay
          ? memory.pleLow
          : memory.pleLow * (1.3 + noise * 1.5 + (weekend ? 0.8 : 0))
    } else {
      const p95 = {
        cpu: usage.cpuP95,
        ebs: usage.ebsP95,
        lazy: memory.lazyWrites,
      }[metric]
      const peak =
        metric === "cpu"
          ? usage.cpuPeak
          : metric === "ebs"
            ? Math.min(100, p95 + 8)
            : Math.round(p95 * 1.6)
      value =
        day === worstDay
          ? peak
          : p95 * (0.7 + noise * 0.3) * (weekend ? 0.55 : 1)
    }
    return { date, value: Math.round(value) }
  })
}
