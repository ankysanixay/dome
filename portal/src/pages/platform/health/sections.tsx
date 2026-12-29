import type { ReactNode } from "react"
import { FilesIcon, HardDriveIcon, ShieldCheckIcon } from "lucide-react"

import { DotList } from "@/components/dot-list"
import { MeterBar } from "@/components/meter-bar"
import { Badge } from "@/components/reui/badge"
import { SummaryCard } from "@/components/summary-card"
import { cn } from "@/lib/utils"
import {
  daysToFullOf,
  filePathOf,
  freePctOf,
  type DatabaseFile,
  type Drive,
  type SecurityCheck,
} from "@/mocks/health"
import { CheckList } from "@/pages/platform/health/check-list"
import {
  healthText,
  healthTones,
  severityBadges,
} from "@/pages/platform/health/status"

function DriveRow({ drive }: { drive: Drive }) {
  const free = freePctOf(drive)
  const days = daysToFullOf(drive)
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-medium">
          {drive.path}{" "}
          <span className="font-normal text-muted-foreground">
            {drive.label}
          </span>
        </span>
        <span className={cn("text-xs", healthText[drive.state])}>
          {free}% free
        </span>
      </div>
      <MeterBar
        value={100 - free}
        max={100}
        tone={healthTones[drive.state]}
        className="h-2"
      />
      <DotList
        className="text-xs text-muted-foreground"
        items={[
          `${drive.usedGb} of ${drive.sizeGb} GB used`,
          drive.growthGbPerDay > 0 && `+${drive.growthGbPerDay} GB/day`,
          drive.growthGbPerDay < 0 && `${drive.growthGbPerDay} GB/day`,
          days === null
            ? drive.growthGbPerDay < 0
              ? "Shrinking"
              : "Not growing"
            : `Full in ${days} days`,
        ]}
      />
    </li>
  )
}

export function DrivesSection({ drives }: { drives: Drive[] }) {
  return (
    <SummaryCard title="Drives" icon={HardDriveIcon}>
      <ul className="flex flex-col gap-4 text-sm">
        {drives.map((drive) => (
          <DriveRow key={drive.path} drive={drive} />
        ))}
      </ul>
    </SummaryCard>
  )
}

// Each database's data and log files, and how full they are inside.
export function FilesSection({
  files,
  showDatabase = true,
}: {
  files: DatabaseFile[]
  // Off on a database's own page, where every file is that database's.
  showDatabase?: boolean
}) {
  return (
    <SummaryCard
      title={showDatabase ? "Database files" : "Files"}
      icon={FilesIcon}
      action={
        <span className="text-xs text-muted-foreground">
          Used is space inside the file
        </span>
      }
    >
      <ul className="divide-y text-xs">
        {files.map((file, index) => (
          <li
            key={`${file.database}-${file.kind}-${index}`}
            className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
          >
            <div className="min-w-0">
              <div className="truncate font-medium">
                {showDatabase
                  ? `${file.database} · ${file.kind}`
                  : `${file.kind} file`}
              </div>
              <div
                className="truncate font-mono text-[11px] text-muted-foreground"
                title={filePathOf(file)}
              >
                {filePathOf(file)}
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div>{file.sizeGb} GB</div>
              <div
                className={cn(
                  "text-muted-foreground",
                  file.kind === "Log" && file.usedPct > 90 && healthText.Warning
                )}
              >
                {file.usedPct}% used
              </div>
            </div>
          </li>
        ))}
      </ul>
    </SummaryCard>
  )
}

// Security checks, the worst failures first.
export function ChecksSection({
  checks,
  title = "Checks",
  children,
}: {
  checks: SecurityCheck[]
  title?: string
  // Facts above the checks, such as login counts.
  children?: ReactNode
}) {
  const order = { High: 0, Medium: 1, Low: 2 }
  const failed = checks.filter(({ passed }) => !passed).length
  const sorted = [...checks]
    // Failures first, then by severity.
    .sort(
      (a, b) =>
        Number(a.passed) - Number(b.passed) ||
        order[a.severity] - order[b.severity]
    )
    .map((check) => ({
      ...check,
      badge: (
        <Badge variant={severityBadges[check.severity]} size="sm">
          {check.severity}
        </Badge>
      ),
    }))
  return (
    <SummaryCard
      title={title}
      icon={ShieldCheckIcon}
      action={
        <span className="text-xs text-muted-foreground">
          {failed === 0 ? "All passed" : `${failed} of ${checks.length} failed`}
        </span>
      }
    >
      {children && <div className="border-b pb-4">{children}</div>}
      <CheckList checks={sorted} />
    </SummaryCard>
  )
}
