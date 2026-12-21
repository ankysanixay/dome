// Sample inventory for the platform mockups. All of it is made up.
import { useSyncExternalStore } from "react"

import type { Platform } from "@/mocks/platforms"

export type InstanceStatus =
  "Healthy" | "Degraded" | "Down" | "Maintenance" | "Inactive"

// Entered by people, in the portal or by spreadsheet import.
export type BusinessData = {
  environment: string
  application: string
  owner: string
  criticality: string
  costCenter: string
  compliance: string
}

// Filled in by the collectors and AWS. Never edited by hand.
export type DiscoveredData = {
  version: string
  edition: string
  os: string
  cores: number
  memoryGb: number
  hosting: string
  privateIp: string
  instanceId: string
  instanceType: string
  region: string
  zone: string
  awsAccount: string
  // Null until discovery first finds it.
  lastDiscovered: Date | null
}

export type InventoryItem = {
  name: string
  status: InstanceStatus
} & BusinessData &
  DiscoveredData

const environments = [
  { name: "Production", code: "PRD" },
  { name: "UAT", code: "UAT" },
  { name: "Development", code: "DEV" },
  { name: "Production", code: "PRD" },
]

const applications = [
  {
    application: "Billing",
    owner: "Finance Systems",
    criticality: "High",
    costCenter: "CC-1010",
    compliance: "SOX",
  },
  {
    application: "Payroll",
    owner: "HR Systems",
    criticality: "High",
    costCenter: "CC-2020",
    compliance: "SOX",
  },
  {
    application: "Customer Portal",
    owner: "Digital",
    criticality: "High",
    costCenter: "CC-3030",
    compliance: "PCI DSS",
  },
  {
    application: "Data Warehouse",
    owner: "Analytics",
    criticality: "Medium",
    costCenter: "CC-4040",
    compliance: "None",
  },
  {
    application: "Document Store",
    owner: "Operations",
    criticality: "Medium",
    costCenter: "CC-5050",
    compliance: "None",
  },
  {
    application: "Reporting",
    owner: "Analytics",
    criticality: "Medium",
    costCenter: "CC-4040",
    compliance: "None",
  },
  {
    application: "Training",
    owner: "HR Systems",
    criticality: "Low",
    costCenter: "CC-2020",
    compliance: "None",
  },
]

const sizes = [
  { instanceType: "r6i.xlarge", cores: 4, memoryGb: 32 },
  { instanceType: "r6i.2xlarge", cores: 8, memoryGb: 64 },
  { instanceType: "r6i.4xlarge", cores: 16, memoryGb: 128 },
  { instanceType: "m6i.2xlarge", cores: 8, memoryGb: 32 },
  { instanceType: "r6i.8xlarge", cores: 32, memoryGb: 256 },
]

const regions = ["us-east-1", "us-west-2", "us-east-1"]

// Shown where a detail doesn't apply or isn't known yet.
export const NONE = "—"

// Discovery last ran two hours ago.
const lastDiscovered = new Date(Date.now() - 2 * 60 * 60 * 1000)

export const notDiscovered: DiscoveredData = {
  version: NONE,
  edition: NONE,
  os: NONE,
  cores: 0,
  memoryGb: 0,
  hosting: NONE,
  privateIp: NONE,
  instanceId: NONE,
  instanceType: NONE,
  region: NONE,
  zone: NONE,
  awsAccount: NONE,
  lastDiscovered: null,
}

function hostingFor(os: string, edition: string) {
  if (os === "Managed by AWS")
    return edition === "Amazon Aurora" ? "Aurora" : "RDS"
  if (os === "Managed by Snowflake") return "Snowflake"
  return os.startsWith("AIX") ? "On-premises" : "EC2"
}

// The AWS details each kind of hosting has.
function awsDetails(hosting: string, environment: string, index: number) {
  const { instanceType } = sizes[index % sizes.length]
  const region = regions[index % regions.length]
  const isEc2 = hosting === "EC2"
  const isRds = hosting === "RDS" || hosting === "Aurora"
  const id = ((index + 1) * 2654435761).toString(16).padStart(17, "0")
  return {
    instanceId: isEc2 ? `i-${id.slice(-17)}` : NONE,
    instanceType: isEc2 ? instanceType : isRds ? `db.${instanceType}` : NONE,
    awsAccount:
      isEc2 || isRds
        ? environment === "Production"
          ? "111122223333"
          : "444455556666"
        : NONE,
    region: hosting === "On-premises" ? NONE : region,
    zone: isEc2 || isRds ? `${region}${"abc"[index % 3]}` : NONE,
    privateIp:
      isEc2 || hosting === "On-premises"
        ? `10.20.${index % 4}.${index + 10}`
        : NONE,
  }
}

function build({
  prefix,
  versions,
  editions,
  systems,
  versionSystems = {},
  statuses = {},
  editionOverrides = {},
}: {
  prefix: string
  // How many instances run each version.
  versions: Record<string, number>
  editions: string[]
  systems: string[]
  // For versions that only run on certain systems.
  versionSystems?: Record<string, string[]>
  // Status by position, for the items that are not healthy.
  statuses?: Record<number, InstanceStatus>
  // Edition by position, where it breaks the usual pattern.
  editionOverrides?: Record<number, string>
}): InventoryItem[] {
  return Object.entries(versions)
    .flatMap(([version, count]) => Array<string>(count).fill(version))
    .map((version, index) => {
      const environment = environments[index % environments.length]
      const edition =
        editionOverrides[index] ?? editions[index % editions.length]
      const options = versionSystems[version] ?? systems
      const os = options[index % options.length]
      const hosting = hostingFor(os, edition)
      return {
        name: `${prefix}${environment.code}-${String(index + 1).padStart(3, "0")}`,
        environment: environment.name,
        status: statuses[index] ?? "Healthy",
        version,
        edition,
        os,
        hosting,
        ...sizes[index % sizes.length],
        ...awsDetails(hosting, environment.name, index),
        lastDiscovered,
        ...applications[index % applications.length],
      }
    })
}

export const inventory: Record<Platform, InventoryItem[]> = {
  "SQL Server": build({
    prefix: "SQL",
    versions: {
      "2019": 62,
      "2022": 48,
      "2016": 12,
      "2017": 10,
      "2025": 6,
      "2012": 3,
      "2008 R2": 1,
    },
    // Lines up with the environments: Developer is never in production.
    editions: ["Enterprise", "Developer", "Developer", "Standard"],
    systems: ["Windows Server 2022", "Windows Server 2019"],
    versionSystems: {
      "2025": ["Windows Server 2025", "Ubuntu 22.04"],
      "2022": ["Windows Server 2022", "Windows Server 2019", "Ubuntu 22.04"],
      "2017": ["Windows Server 2019"],
      "2016": ["Windows Server 2016"],
      "2012": ["Windows Server 2012 R2"],
      "2008 R2": ["Windows Server 2012 R2"],
    },
    // Test servers on a paid edition, which Licensing flags.
    editionOverrides: { 5: "Enterprise", 22: "Standard", 41: "Standard" },
    statuses: {
      6: "Maintenance",
      10: "Down",
      13: "Degraded",
      36: "Maintenance",
      57: "Degraded",
      113: "Degraded",
    },
  }),
  Oracle: build({
    prefix: "ORA",
    versions: { "19c": 14, "23ai": 4 },
    editions: ["Enterprise", "Standard 2"],
    systems: ["Oracle Linux 8", "Oracle Linux 9"],
  }),
  PostgreSQL: build({
    prefix: "PG",
    versions: { "16": 11, "17": 9, "18": 4 },
    editions: ["Community", "Amazon RDS", "Amazon Aurora"],
    systems: ["Ubuntu 24.04", "Managed by AWS", "Managed by AWS"],
  }),
  Db2: build({
    prefix: "DB2",
    versions: { "11.5": 7, "12.1": 2 },
    editions: ["Standard", "Advanced"],
    systems: ["RHEL 9", "AIX 7.3"],
  }),
  Snowflake: build({
    prefix: "SNOW",
    versions: { Managed: 6 },
    editions: ["Enterprise", "Business Critical"],
    systems: ["Managed by Snowflake"],
  }),
}

// What people change in the portal: business details, added servers and
// servers marked inactive. Kept for the session, so the Inventory grid and
// a server's page agree. Mockup only: lost on reload.
const edited: Partial<Record<Platform, InventoryItem[]>> = {}
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const currentInventory = (platform: Platform) =>
  (edited[platform] ??= inventory[platform])

function update(platform: Platform, items: InventoryItem[]) {
  edited[platform] = items
  listeners.forEach((listener) => listener())
}

// A platform's servers with the session's changes; re-renders on a change.
export const useInventory = (platform: Platform) =>
  useSyncExternalStore(subscribe, () => currentInventory(platform))

// Adds a server, or changes the one called `previousName`, which can be a
// rename.
export function saveItem(
  platform: Platform,
  item: InventoryItem,
  previousName = item.name
) {
  const items = currentInventory(platform)
  update(
    platform,
    items.some(({ name }) => name === previousName)
      ? items.map((other) => (other.name === previousName ? item : other))
      : [...items, item]
  )
}

export function setInactive(
  platform: Platform,
  name: string,
  inactive: boolean
) {
  update(
    platform,
    currentInventory(platform).map((item) =>
      item.name === name
        ? { ...item, status: inactive ? "Inactive" : "Healthy" }
        : item
    )
  )
}
