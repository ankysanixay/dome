import {
  LightbulbIcon,
  PiggyBankIcon,
  ReceiptTextIcon,
  ShieldAlertIcon,
} from "lucide-react"

import { IconChip } from "@/components/icon-chip"
import { DetailList } from "@/components/detail-list"
import { SummaryCard } from "@/components/summary-card"
import { Badge } from "@/components/reui/badge"
import type { LicenseRow } from "@/mocks/licensing"
import { formatMoney } from "@/mocks/pricing"
import {
  licenseBadges,
  opportunityIcons,
} from "@/pages/platform/licensing/status"

// A server's license: what could change and how, beside how it stands.
export function LicenseDetails({ row }: { row: LicenseRow }) {
  const { license, sizing } = row.server
  // Biggest saving first.
  const findings = [...row.findings].sort((a, b) => b.monthly - a.monthly)

  // What to do on the left: any risk, then the savings; the license as it
  // stands on the right.
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        {row.risk && (
          <SummaryCard title="Under-licensed" icon={ShieldAlertIcon}>
            <p className="text-xs">
              Runs {license.edition}, but the instance is billed for{" "}
              {license.billedEdition} ({license.usageOperation.code}).
            </p>
            <Recommendation>{row.risk.recommendation}</Recommendation>
            <p className="text-xs text-muted-foreground">
              Fixing it costs {formatMoney(row.risk.monthly)} more per month.
            </p>
          </SummaryCard>
        )}

        <SummaryCard
          title="Opportunities"
          icon={PiggyBankIcon}
          action={
            findings.length > 0 && (
              <span className="text-xs text-muted-foreground">
                Up to {formatMoney(row.savings)} per month
                {findings.length > 1 && "; they overlap"}
              </span>
            )
          }
        >
          {findings.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {row.risk
                ? "None until it's licensed for the edition it runs."
                : "Nothing to change: it's licensed and billed the cheapest way it can be."}
            </p>
          ) : (
            <ol className="flex flex-col divide-y">
              {findings.map((finding) => (
                <li
                  key={finding.kind}
                  className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="flex items-center gap-2 text-sm font-medium">
                      <IconChip
                        size="sm"
                        icon={opportunityIcons[finding.kind]}
                      />
                      {finding.kind}
                    </h4>
                    <span className="shrink-0 text-xs font-medium tabular-nums">
                      Saves {formatMoney(finding.monthly)} per month
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {finding.detail}
                  </p>
                  <Recommendation>{finding.recommendation}</Recommendation>
                </li>
              ))}
            </ol>
          )}
        </SummaryCard>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <SummaryCard
          title="Current license"
          icon={ReceiptTextIcon}
          className="bg-muted/50"
          action={
            <Badge variant={licenseBadges[row.status]} size="sm">
              {row.status}
            </Badge>
          }
        >
          <DetailList
            details={[
              ["Edition installed", license.edition],
              [
                "AWS billing code",
                `${license.usageOperation.code}: ${license.usageOperation.label}`,
              ],
              [
                "Paid by",
                row.paidBy === "AWS"
                  ? "AWS, license included"
                  : row.paidBy === "BYOL"
                    ? "BYOL, your own licenses"
                    : "Free (Developer)",
              ],
              ["Cores licensed", String(license.cores)],
              ["SQL license per month", formatMoney(license.monthly)],
              ["Instance type", sizing.current.name],
              ["EC2 per month", formatMoney(sizing.current.monthly)],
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
                    : "Yes, but AWS still bills it",
              ],
            ]}
          />
        </SummaryCard>
      </div>
    </div>
  )
}

function Recommendation({ children }: { children: string }) {
  return (
    <p className="flex gap-2 rounded-md bg-muted px-2.5 py-2 text-xs">
      <LightbulbIcon
        aria-hidden
        className="mt-px size-3.5 shrink-0 text-muted-foreground"
      />
      <span>
        <span className="font-medium">Recommendation: </span>
        {children}
      </span>
    </p>
  )
}
