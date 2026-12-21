import { LightbulbIcon } from "lucide-react"

import { IconChip } from "@/components/icon-chip"
import { DetailList } from "@/components/detail-list"
import { DetailSection } from "@/components/detail-section"
import { Badge } from "@/components/reui/badge"
import { cn } from "@/lib/utils"
import type { LicenseRow } from "@/mocks/licensing"
import { formatMoney } from "@/mocks/pricing"
import { healthText } from "@/pages/platform/health/status"
import {
  licenseBadges,
  opportunityIcons,
} from "@/pages/platform/licensing/status"

// A server's license as it stands, then what could change and how.
export function LicenseDetails({ row }: { row: LicenseRow }) {
  const { license, sizing } = row.server
  // Biggest saving first.
  const findings = [...row.findings].sort((a, b) => b.monthly - a.monthly)

  return (
    <>
      <DetailSection
        title="Current license"
        muted
        aside={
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
                : row.paidBy === "Your own"
                  ? "Your own licenses"
                  : "Free (Developer)",
            ],
            ["Cores licensed", String(license.cores)],
            ["SQL Server a month", formatMoney(license.monthly)],
            [
              "Instance",
              `${sizing.current.name}, ${formatMoney(sizing.current.monthly)} a month`,
            ],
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
      </DetailSection>

      {row.risk && (
        <DetailSection
          title="Compliance risk"
          aside={
            <Badge variant="destructive-light" size="sm">
              Under-licensed
            </Badge>
          }
        >
          <p className="text-xs">
            Runs {license.edition}, but AWS bills {license.billedEdition} (
            {license.usageOperation.code}).
          </p>
          <Recommendation>{row.risk.recommendation}</Recommendation>
          <p className={cn("text-xs", healthText.Critical)}>
            Fixing it costs {formatMoney(row.risk.monthly)} more a month.
          </p>
        </DetailSection>
      )}

      <DetailSection
        title="Opportunities"
        aside={
          findings.length > 0 && (
            <span className="text-xs text-muted-foreground">
              Up to {formatMoney(row.savings)} a month
              {findings.length > 1 && "; they overlap"}
            </span>
          )
        }
      >
        {findings.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {row.risk
              ? "None until the compliance risk is fixed."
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
                      icon={opportunityIcons[finding.kind].icon}
                      tone={opportunityIcons[finding.kind].tone}
                    />
                    {finding.kind}
                  </h4>
                  <span className="shrink-0 text-xs font-medium tabular-nums">
                    Saves {formatMoney(finding.monthly)} a month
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
      </DetailSection>
    </>
  )
}

function Recommendation({ children }: { children: string }) {
  return (
    <p className="flex gap-2 rounded-md bg-accent px-2.5 py-2 text-xs text-accent-foreground">
      <LightbulbIcon
        aria-hidden
        className="mt-px size-3.5 shrink-0 text-chart-3"
      />
      <span>
        <span className="font-medium">Recommendation: </span>
        {children}
      </span>
    </p>
  )
}
