// Rough prices for the mockups: EC2 on-demand with Windows in us-east-1,
// and SQL Server licenses. Not quotes; the real ones come from AWS and the
// licensing team.

export type InstanceType = {
  name: string
  vcpus: number
  memoryGb: number
  // The instance's baseline EBS throughput, which caps all its disks together.
  ebsMBps: number
  monthly: number
}

// Sizes in order, so "one size up or down" is the next one in the family.
export const instanceFamilies: Record<string, InstanceType[]> = {
  r6i: [
    { name: "r6i.xlarge", vcpus: 4, memoryGb: 32, ebsMBps: 156, monthly: 318 },
    { name: "r6i.2xlarge", vcpus: 8, memoryGb: 64, ebsMBps: 312, monthly: 637 },
    {
      name: "r6i.4xlarge",
      vcpus: 16,
      memoryGb: 128,
      ebsMBps: 625,
      monthly: 1274,
    },
    {
      name: "r6i.8xlarge",
      vcpus: 32,
      memoryGb: 256,
      ebsMBps: 1250,
      monthly: 2549,
    },
    {
      name: "r6i.12xlarge",
      vcpus: 48,
      memoryGb: 384,
      ebsMBps: 1875,
      monthly: 3823,
    },
  ],
  m6i: [
    { name: "m6i.xlarge", vcpus: 4, memoryGb: 16, ebsMBps: 156, monthly: 274 },
    { name: "m6i.2xlarge", vcpus: 8, memoryGb: 32, ebsMBps: 312, monthly: 549 },
    {
      name: "m6i.4xlarge",
      vcpus: 16,
      memoryGb: 64,
      ebsMBps: 625,
      monthly: 1098,
    },
  ],
}

export function instanceType(name: string) {
  const family = instanceFamilies[name.split(".")[0]]
  return family?.find((type) => type.name === name)
}

// One size up (1) or down (-1) in the same family, if there is one.
export function neighbor(name: string, step: 1 | -1) {
  const family = instanceFamilies[name.split(".")[0]] ?? []
  const index = family.findIndex((type) => type.name === name)
  return index < 0 ? undefined : family[index + step]
}

export type LicenseModel = "License included" | "Bring your own"

// SQL Server is licensed per core, at least 4 per server. License included
// is billed by AWS per vCPU; bring your own costs its Software Assurance.
export const MIN_CORES = 4

const perCoreMonthly: Record<LicenseModel, Record<string, number>> = {
  "License included": { Enterprise: 274, Standard: 88, Developer: 0 },
  "Bring your own": { Enterprise: 157, Standard: 41, Developer: 0 },
}

export const licensedCores = (edition: string, vcpus: number) =>
  edition === "Developer" ? 0 : Math.max(MIN_CORES, vcpus)

export const licenseMonthly = (
  model: LicenseModel,
  edition: string,
  cores: number
) => (perCoreMonthly[model][edition] ?? 0) * cores

// Standard edition uses no more than this, so more is paid for and idle.
export const standardLimits = { cores: 24, memoryGb: 128 }

export const formatMoney = (amount: number) =>
  `$${Math.round(amount).toLocaleString()}`

// AWS's usage operation: the billing code an instance gets from the image
// it was launched from, which says what AWS bills for beyond the hardware.
export type UsageOperation = {
  code: string
  label: string
  os: "Windows" | "Linux"
  // The SQL Server edition AWS bills for; unset when it bills none, so the
  // license has to be your own (or Developer, which is free).
  sqlEdition?: "Enterprise" | "Standard" | "Web"
}

export const usageOperations: UsageOperation[] = [
  { code: "RunInstances", label: "Linux/UNIX", os: "Linux" },
  { code: "RunInstances:0002", label: "Windows", os: "Windows" },
  {
    code: "RunInstances:0800",
    label: "Windows, bring your own license",
    os: "Windows",
  },
  {
    code: "RunInstances:0102",
    label: "Windows with SQL Server Enterprise",
    os: "Windows",
    sqlEdition: "Enterprise",
  },
  {
    code: "RunInstances:0006",
    label: "Windows with SQL Server Standard",
    os: "Windows",
    sqlEdition: "Standard",
  },
  {
    code: "RunInstances:0202",
    label: "Windows with SQL Server Web",
    os: "Windows",
    sqlEdition: "Web",
  },
  {
    code: "RunInstances:0100",
    label: "Linux with SQL Server Enterprise",
    os: "Linux",
    sqlEdition: "Enterprise",
  },
  {
    code: "RunInstances:0004",
    label: "Linux with SQL Server Standard",
    os: "Linux",
    sqlEdition: "Standard",
  },
  {
    code: "RunInstances:0200",
    label: "Linux with SQL Server Web",
    os: "Linux",
    sqlEdition: "Web",
  },
]

export const usageOperation = (code: string) =>
  usageOperations.find((operation) => operation.code === code)!

// The code for an OS and the SQL Server edition AWS should bill, if any.
export function usageOperationFor(
  os: UsageOperation["os"],
  sqlEdition?: UsageOperation["sqlEdition"]
) {
  return usageOperations.find(
    (operation) =>
      operation.os === os &&
      operation.sqlEdition === sqlEdition &&
      operation.code !== "RunInstances:0800"
  )!
}

// Higher is more expensive, for comparing what's billed with what runs.
export const editionRank: Record<string, number> = {
  Developer: 0,
  Express: 0,
  Web: 1,
  Standard: 2,
  Enterprise: 3,
}
