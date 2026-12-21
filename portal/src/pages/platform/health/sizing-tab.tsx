import { useMemo } from "react"

import { DetailList } from "@/components/detail-list"
import { DetailSection } from "@/components/detail-section"
import { Badge } from "@/components/reui/badge"
import { UsageChart } from "@/components/usage-chart"
import { cn } from "@/lib/utils"
import type { ServerHealth } from "@/mocks/health"
import { formatMoney, type InstanceType } from "@/mocks/pricing"
import { SIZING_DAYS, sizingLimits, usageSeries } from "@/mocks/sizing"
import { MemorySection } from "@/pages/platform/health/memory-section"
import { healthBadges } from "@/pages/platform/health/status"

const percent = (value: number) => `${value}%`
const seconds = (value: number) =>
  value >= 1000 ? `${(value / 1000).toFixed(1)}K s` : `${value} s`

type Option = { type: InstanceType; vcpus: number; monthly: number }

// The current instance beside the suggested one.
function Comparison({ now, next }: { now: Option; next: Option }) {
  const rows: [string, (option: Option) => string][] = [
    ["Instance type", ({ type }) => type.name],
    [
      "vCPUs",
      ({ type, vcpus }) =>
        vcpus === type.vcpus ? String(vcpus) : `${vcpus} of ${type.vcpus}`,
    ],
    ["Memory", ({ type }) => `${type.memoryGb} GB`],
    ["Disk limit", ({ type }) => `${type.ebsMBps} MB/s`],
    ["EC2", ({ type }) => formatMoney(type.monthly)],
    ["SQL license", ({ type, monthly }) => formatMoney(monthly - type.monthly)],
    ["Total a month", ({ monthly }) => formatMoney(monthly)],
  ]
  return (
    <table className="w-full text-xs">
      <thead className="text-muted-foreground">
        <tr>
          <th className="pb-1.5 text-left font-normal">
            <span className="sr-only">Detail</span>
          </th>
          <th className="pb-1.5 text-right font-normal">Now</th>
          <th className="pb-1.5 text-right font-normal">Suggested</th>
        </tr>
      </thead>
      <tbody className="divide-y tabular-nums">
        {rows.map(([label, value]) => (
          <tr
            key={label}
            className={cn(label === "Total a month" && "font-medium")}
          >
            <th scope="row" className="py-1.5 text-left font-normal">
              {label}
            </th>
            <td className="py-1.5 text-right">{value(now)}</td>
            <td
              className={cn(
                "py-1.5 text-right",
                value(now) !== value(next) && "font-medium"
              )}
            >
              {value(next)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function SizingTab({ server }: { server: ServerHealth }) {
  const { sizing, license } = server
  const { current, memory } = sizing
  const series = useMemo(
    () => ({
      cpu: usageSeries(sizing, "cpu", server.index),
      ple: usageSeries(sizing, "ple", server.index),
      lazy: usageSeries(sizing, "lazy", server.index),
      ebs: usageSeries(sizing, "ebs", server.index),
    }),
    [sizing, server.index]
  )
  // A round top a little above the highest value or the limit.
  const scaleTop = (values: { value: number }[], limit: number, step: number) =>
    Math.ceil(
      (Math.max(limit, ...values.map(({ value }) => value)) * 1.1) / step
    ) * step
  const pleMax = scaleTop(series.ple, memory.pleTarget, 1000)
  const lazyMax = scaleTop(series.lazy, sizingLimits.lazyWrites, 10)

  const now = {
    type: current,
    vcpus: current.vcpus,
    monthly: sizing.monthlyNow,
  }
  const next = sizing.suggested
    ? {
        type: sizing.suggested,
        vcpus: sizing.activeVcpus ?? sizing.suggested.vcpus,
        monthly: sizing.monthlySuggested,
      }
    : sizing.activeVcpus
      ? {
          type: current,
          vcpus: sizing.activeVcpus,
          monthly: sizing.monthlySuggested,
        }
      : undefined
  const difference = sizing.monthlyNow - sizing.monthlySuggested

  return (
    <>
      <DetailSection
        title={sizing.verdict}
        aside={
          <Badge variant={healthBadges[sizing.state]} size="sm">
            {current.name}
          </Badge>
        }
      >
        <ul className="flex flex-col gap-1.5 text-xs">
          {sizing.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </DetailSection>
      {next ? (
        <DetailSection
          title={
            sizing.suggested ? "Suggested size" : "Suggested: Optimize CPUs"
          }
          aside={
            <span className="text-xs font-medium">
              {difference >= 0
                ? `Saves ${formatMoney(difference)} a month`
                : `Costs ${formatMoney(-difference)} more a month`}
            </span>
          }
        >
          <Comparison now={now} next={next} />
          {license.model === "License included" &&
            sizing.verdict === "Over-sized" && (
              <p className="text-xs text-muted-foreground">
                AWS bills license-included SQL Server on the instance's full
                vCPU count, so this saves through a smaller instance, not
                Optimize CPUs.
              </p>
            )}
        </DetailSection>
      ) : (
        <DetailSection title="Instance">
          <DetailList
            details={[
              ["Instance type", current.name],
              ["vCPUs", String(current.vcpus)],
              ["Memory", `${current.memoryGb} GB`],
              ["Disk limit", `${current.ebsMBps} MB/s`],
              ["EC2 a month", formatMoney(current.monthly)],
              ["SQL license a month", formatMoney(license.monthly)],
            ]}
          />
        </DetailSection>
      )}
      <MemorySection memory={memory} checks={sizing.memoryChecks} />
      <DetailSection
        title="Usage"
        aside={
          <span className="text-xs text-muted-foreground">
            Last {SIZING_DAYS} days
          </span>
        }
        className="gap-5"
      >
        <UsageChart
          label="CPU, busiest 5% each day"
          points={series.cpu}
          max={100}
          formatValue={percent}
          limit={{ value: sizingLimits.cpuHigh, label: "Busy" }}
        />
        <UsageChart
          label="Page life expectancy, lowest each day"
          points={series.ple}
          max={pleMax}
          formatValue={seconds}
          limit={{ value: memory.pleTarget, label: "Target" }}
        />
        <UsageChart
          label="Lazy writes a second, busiest 5% each day"
          points={series.lazy}
          max={lazyMax}
          formatValue={String}
          limit={{ value: sizingLimits.lazyWrites, label: "Pressure" }}
        />
        <UsageChart
          label="Disk throughput, share of the instance's limit"
          points={series.ebs}
          max={100}
          formatValue={percent}
          limit={{ value: sizingLimits.ebsHigh, label: "Near the limit" }}
        />
      </DetailSection>
      <DetailSection
        title="License"
        muted
        aside={
          license.billing !== "Matches" && (
            <Badge
              variant={
                license.billing === "Under-licensed"
                  ? "destructive-light"
                  : "warning-light"
              }
              size="sm"
            >
              {license.billing}
            </Badge>
          )
        }
      >
        {license.billing !== "Matches" && (
          <p className="text-xs">
            AWS bills {license.billedEdition} but {license.edition} is
            installed.{" "}
            {license.billing === "Overpaying"
              ? "Change the billing code to stop paying for the difference."
              : "It needs a license of its own, or the right billing code."}
          </p>
        )}
        <DetailList
          details={[
            ["Edition installed", license.edition],
            [
              "AWS billing code",
              `${license.usageOperation.code}: ${license.usageOperation.label}`,
            ],
            [
              "Paid by",
              license.edition === "Developer"
                ? "Free for non-production"
                : license.model,
            ],
            ["Cores licensed", String(license.cores)],
            ["A month", formatMoney(license.monthly)],
            [
              "Enterprise features used",
              license.enterpriseFeatures.join(", ") ||
                (license.edition === "Enterprise" ? "None" : "—"),
            ],
            [
              "Passive secondary",
              !license.passive
                ? "No"
                : license.model === "Bring your own"
                  ? "Yes, free with Software Assurance"
                  : "Yes, but license included still bills it",
            ],
          ]}
        />
      </DetailSection>
    </>
  )
}
