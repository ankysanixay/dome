import { useMemo } from "react"

import { DetailList } from "@/components/detail-list"
import {
  ArrowRightLeftIcon,
  CpuIcon,
  GaugeIcon,
  HardDriveIcon,
  ReceiptTextIcon,
  ServerIcon,
} from "lucide-react"

import { SummaryCard } from "@/components/summary-card"
import { Badge } from "@/components/reui/badge"
import { UsageChart } from "@/components/usage-chart"
import { cn } from "@/lib/utils"
import type { ServerHealth } from "@/mocks/health"
import { formatMoney, type InstanceType } from "@/mocks/pricing"
import { SIZING_DAYS, sizingLimits, usageSeries } from "@/mocks/sizing"
import { CheckIcon } from "@/pages/platform/health/check-list"
import {
  ChartStatus,
  MemorySection,
} from "@/pages/platform/health/memory-section"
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
    ["Total per month", ({ monthly }) => formatMoney(monthly)],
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
            className={cn(label === "Total per month" && "font-medium")}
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
  const failedChecks = sizing.memoryChecks.filter(({ passed }) => !passed)

  // CPU, memory and disk on the left; the verdict, the instance and its
  // license on the right.
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <SummaryCard
          title="CPU"
          icon={CpuIcon}
          action={
            <span className="text-xs text-muted-foreground">
              {current.vcpus} vCPUs · last {SIZING_DAYS} days
            </span>
          }
        >
          <UsageChart
            label="CPU, busiest 5% each day"
            points={series.cpu}
            max={100}
            formatValue={percent}
            limit={{ value: sizingLimits.cpuHigh, label: "Busy" }}
          />
        </SummaryCard>
        <MemorySection memory={memory} checks={sizing.memoryChecks}>
          <UsageChart
            label="Page life expectancy, lowest each day"
            status={
              <ChartStatus
                checks={sizing.memoryChecks}
                name="Page life expectancy"
              />
            }
            points={series.ple}
            max={pleMax}
            formatValue={seconds}
            limit={{ value: memory.pleTarget, label: "Target" }}
          />
          <UsageChart
            label="Lazy writes a second, busiest 5% each day"
            status={
              <ChartStatus checks={sizing.memoryChecks} name="Lazy writes" />
            }
            points={series.lazy}
            max={lazyMax}
            formatValue={String}
            limit={{ value: sizingLimits.lazyWrites, label: "Pressure" }}
          />
        </MemorySection>
        <SummaryCard
          title="Disk"
          icon={HardDriveIcon}
          action={
            <span className="text-xs text-muted-foreground">
              {current.ebsMBps} MB/s limit · last {SIZING_DAYS} days
            </span>
          }
        >
          <UsageChart
            label="Disk throughput, share of the instance's limit"
            points={series.ebs}
            max={100}
            formatValue={percent}
            limit={{ value: sizingLimits.ebsHigh, label: "Near the limit" }}
          />
        </SummaryCard>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <SummaryCard
          title={sizing.verdict}
          icon={GaugeIcon}
          action={
            <Badge variant={healthBadges[sizing.state]} size="sm">
              {current.name}
            </Badge>
          }
        >
          <ul className="flex flex-col gap-1.5 text-xs">
            {sizing.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
            {/* Failed memory checks need action whatever the size, so
                they're listed here too; the Memory card has them all. */}
            {failedChecks.map(({ check, detail }) => (
              <li key={check} className="flex items-start gap-2">
                <CheckIcon passed={false} className="size-3.5" />
                <span>
                  <span className="font-medium">{check}:</span> {detail}
                </span>
              </li>
            ))}
          </ul>
        </SummaryCard>
        {next ? (
          <SummaryCard
            title={
              sizing.suggested ? "Suggested size" : "Suggested: Optimize CPUs"
            }
            icon={ArrowRightLeftIcon}
            action={
              <span className="text-xs font-medium">
                {difference >= 0
                  ? `Saves ${formatMoney(difference)} per month`
                  : `Costs ${formatMoney(-difference)} more per month`}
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
          </SummaryCard>
        ) : (
          <SummaryCard title="Instance" icon={ServerIcon}>
            <DetailList
              details={[
                ["Instance type", current.name],
                ["vCPUs", String(current.vcpus)],
                ["Memory", `${current.memoryGb} GB`],
                ["Disk limit", `${current.ebsMBps} MB/s`],
                ["EC2 per month", formatMoney(current.monthly)],
                ["SQL license per month", formatMoney(license.monthly)],
              ]}
            />
          </SummaryCard>
        )}
        <SummaryCard
          title="License"
          icon={ReceiptTextIcon}
          className="bg-muted/50"
          action={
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
              ["Per month", formatMoney(license.monthly)],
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
        </SummaryCard>
      </div>
    </div>
  )
}
