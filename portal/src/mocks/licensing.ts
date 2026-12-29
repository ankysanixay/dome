// Sample SQL Server licensing for the platform mockups, built from each
// server's license and sizing. All of it is made up.
import { serverHealth, type ServerHealth } from "@/mocks/health"
import type { Platform } from "@/mocks/platforms"
import {
  licenseMonthly,
  MIN_CORES,
  standardLimits,
  usageOperationFor,
  formatMoney,
  type UsageOperation,
} from "@/mocks/pricing"

// Core licenses the company owns with Software Assurance, by edition.
export const ownedCores: Record<string, number> = {
  Enterprise: 96,
  Standard: 64,
}

export type SavingKind =
  | "Fix billing code"
  | "Move to Developer"
  | "Move to Standard"
  | "Use own licenses"
  | "Resize instance"

// One way a server could cost less.
export type Finding = {
  kind: SavingKind
  detail: string
  // What to do about it, step by step where it helps.
  recommendation: string
  monthly: number
}

function savingsFor(server: ServerHealth): Finding[] {
  const { license, sizing } = server
  const found: Finding[] = []
  const paid = license.edition !== "Developer"
  const os = license.usageOperation.os
  // The code the server should have if its license were your own.
  const ownCode = usageOperationFor(os).code

  if (license.billing === "Overpaying") {
    const correctCode = usageOperationFor(
      os,
      paid ? (license.edition as UsageOperation["sqlEdition"]) : undefined
    )
    const correct = paid
      ? licenseMonthly(
          "License included",
          license.edition,
          Math.max(MIN_CORES, server.sizing.current.vcpus)
        )
      : 0
    found.push({
      kind: "Fix billing code",
      detail: `AWS bills ${license.billedEdition} (${license.usageOperation.code}) but ${license.edition} is installed.`,
      recommendation: `Confirm the installed edition, then change the license type in AWS License Manager to ${correctCode.label} (${correctCode.code}), or relaunch from an image with that code.`,
      monthly: license.monthly - correct,
    })
  }

  const standardCode = usageOperationFor(os, "Standard")
  if (paid && server.environment !== "Production")
    found.push({
      kind: "Move to Developer",
      detail: `A ${server.environment} server on ${license.edition}. Developer is free outside production.`,
      recommendation: `Rebuild it on Developer edition in its next refresh, and bill it as ${usageOperationFor(os).label} (${ownCode}).`,
      monthly: license.monthly,
    })
  else if (
    license.edition === "Enterprise" &&
    license.enterpriseFeatures.length === 0 &&
    license.cores <= standardLimits.cores &&
    license.monthly > 0
  )
    found.push({
      kind: "Move to Standard",
      detail: "Uses no Enterprise-only features and fits Standard's limits.",
      recommendation: `Check with the application owner that no Enterprise features are planned. Moving down an edition means a reinstall or a migration to a new Standard instance${license.model === "License included" ? `, billed as ${standardCode.code}` : ""}.`,
      monthly:
        license.monthly -
        licenseMonthly(license.model, "Standard", license.cores),
    })

  if (paid && license.passive && license.model === "License included")
    found.push({
      kind: "Use own licenses",
      detail:
        "Passive secondary. Free with your own licenses and Software Assurance.",
      recommendation: `Change the license type to your own (${ownCode}) in AWS License Manager. Software Assurance covers it only while it stays passive: no user queries or reports.`,
      monthly: license.monthly,
    })

  if (
    sizing.verdict === "Over-sized" &&
    sizing.monthlyNow > sizing.monthlySuggested
  )
    found.push({
      kind: "Resize instance",
      detail: [
        sizing.suggested &&
          `${sizing.current.name} to ${sizing.suggested.name}.`,
        sizing.activeVcpus && `Optimize CPUs to ${sizing.activeVcpus} vCPUs.`,
      ]
        .filter(Boolean)
        .join(" "),
      recommendation: sizing.suggested
        ? `In a maintenance window, stop the instance, change its type to ${sizing.suggested.name}${sizing.activeVcpus ? ` with ${sizing.activeVcpus} vCPUs active` : ""}, and start it.${license.passive ? "" : " Fail over first if it's in an availability group."}`
        : `Stop the instance and set its CPU options to ${sizing.activeVcpus} vCPUs; the memory stays the same.`,
      monthly: sizing.monthlyNow - sizing.monthlySuggested,
    })

  return found.filter(({ monthly }) => monthly > 0)
}

export type LicenseStatus = "Under-licensed" | "Savings opportunity" | "OK"

// One server's license as it stands, with what could change.
export type LicenseRow = {
  id: string
  name: string
  environment: string
  edition: string
  code: string
  paidBy: string
  cores: number
  memoryGb: number
  monthly: number
  status: LicenseStatus
  // The biggest single saving; they overlap, so they don't add up.
  savings: number
  findings: Finding[]
  // For an under-licensed server: what fixing it costs, and how.
  risk?: { monthly: number; recommendation: string }
  server: ServerHealth
}

export type LicenseSummary = {
  rows: LicenseRow[]
  // Licensed cores by edition, and the Developer servers that are free.
  cores: Record<string, number>
  developerServers: number
  servers: { included: number; own: number }
  monthly: { included: number; own: number }
  // Cores in use under your own licenses, by edition.
  ownInUse: Record<string, number>
  // Servers running an edition above what AWS bills for, and what the
  // difference would cost a month.
  risks: { server: ServerHealth; monthly: number }[]
  // Servers and license cost by AWS billing code.
  codes: { operation: UsageOperation; servers: number; monthly: number }[]
}

function build(platform: Platform): LicenseSummary {
  const servers = serverHealth(platform)
  const summary: LicenseSummary = {
    cores: { Enterprise: 0, Standard: 0 },
    developerServers: 0,
    servers: { included: 0, own: 0 },
    monthly: { included: 0, own: 0 },
    ownInUse: { Enterprise: 0, Standard: 0 },
    rows: [],
    risks: [],
    codes: [],
  }
  // Cores used under your own licenses first, so each server's advice can
  // count what's spare. Software Assurance covers passive secondaries.
  for (const { license } of servers)
    if (
      license.edition !== "Developer" &&
      license.model === "Bring your own" &&
      !license.passive
    )
      summary.ownInUse[license.edition] += license.cores

  const codes = new Map<string, LicenseSummary["codes"][number]>()
  for (const server of servers) {
    const { license } = server
    const paid = license.edition !== "Developer"
    const own = license.model === "Bring your own"
    if (paid) summary.cores[license.edition] += license.cores
    else summary.developerServers++
    // Developer costs nothing, unless AWS bills it as a paid edition.
    if (paid || license.billedEdition) {
      summary.servers[own ? "own" : "included"]++
      summary.monthly[own ? "own" : "included"] += license.monthly
    }
    let risk: LicenseRow["risk"]
    if (license.billing === "Under-licensed") {
      const monthly =
        licenseMonthly(
          "License included",
          license.edition,
          Math.max(MIN_CORES, server.sizing.current.vcpus)
        ) - license.monthly
      const spare =
        (ownedCores[license.edition] ?? 0) - summary.ownInUse[license.edition]
      const code = usageOperationFor(
        license.usageOperation.os,
        license.edition as UsageOperation["sqlEdition"]
      )
      risk = {
        monthly,
        recommendation: `Change the billing code to ${code.label} (${code.code}) for ${formatMoney(monthly)} more per month, or cover its ${license.cores} cores with your own ${license.edition} licenses${spare > 0 ? ` (${spare} spare)` : ", which would need more bought"}.`,
      }
      summary.risks.push({ server, monthly })
    }
    const findings = savingsFor(server)
    summary.rows.push({
      id: server.name,
      name: server.name,
      environment: server.environment,
      edition: license.edition,
      code: license.usageOperation.code,
      paidBy: !paid && !license.billedEdition ? "Free" : own ? "BYOL" : "AWS",
      cores: license.cores,
      memoryGb: server.sizing.current.memoryGb,
      monthly: license.monthly,
      status: risk
        ? "Under-licensed"
        : findings.length
          ? "Savings opportunity"
          : "OK",
      savings: Math.max(0, ...findings.map(({ monthly }) => monthly)),
      findings,
      risk,
      server,
    })
    const code = codes.get(license.usageOperation.code) ?? {
      operation: license.usageOperation,
      servers: 0,
      monthly: 0,
    }
    code.servers++
    code.monthly += license.monthly
    codes.set(license.usageOperation.code, code)
  }
  summary.codes = [...codes.values()].sort((a, b) => b.servers - a.servers)
  return summary
}

const cache = new Map<Platform, LicenseSummary>()

export function licenseSummary(platform: Platform) {
  if (!cache.has(platform)) cache.set(platform, build(platform))
  return cache.get(platform)!
}
