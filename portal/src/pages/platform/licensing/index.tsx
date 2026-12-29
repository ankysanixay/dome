import {
  CircleCheckIcon,
  CpuIcon,
  KeyRoundIcon,
  PiggyBankIcon,
  ReceiptTextIcon,
  ShieldAlertIcon,
  TriangleAlertIcon,
  WalletIcon,
} from "lucide-react"
import { useCallback, useMemo } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"

import { CellLink, EnvBadge } from "@/components/grid/cells"
import { gridColumn } from "@/components/grid/column"
import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { IconChip } from "@/components/icon-chip"
import { MeterBar } from "@/components/meter-bar"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/reui/badge"
import { SimpleTable } from "@/components/simple-table"
import { StatTile } from "@/components/stat-tile"
import { SummaryCard } from "@/components/summary-card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { plural } from "@/lib/format"
import { serverPath } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import type { Platform } from "@/mocks/platforms"
import {
  licenseSummary,
  ownedCores,
  type LicenseRow,
  type LicenseSummary,
  type SavingKind,
} from "@/mocks/licensing"
import { formatMoney, standardLimits } from "@/mocks/pricing"
import {
  licenseRank,
  opportunityIcons,
} from "@/pages/platform/licensing/status"
import { LicenseStatusIcon } from "@/pages/platform/licensing/license-status-icon"

const column = gridColumn<LicenseRow>

// A server's Licensing tab.
type PathOf = (row: LicenseRow) => string

function licenseColumns(pathOf: PathOf) {
  return [
    {
      ...column("name", "Server", 120, {
        cell: (row) => <CellLink to={pathOf(row)}>{row.name}</CellLink>,
      }),
      enableHiding: false,
    },
    {
      ...column("status", "Status", 85, {
        centered: true,
        cell: ({ status }) => <LicenseStatusIcon status={status} />,
      }),
      // Risks first, then servers with a savings opportunity.
      accessorFn: ({ status }: LicenseRow) => licenseRank[status],
    },
    column("environment", "Env", 110, {
      fullTitle: "Environment",
      centered: true,
      cell: ({ environment }) => <EnvBadge environment={environment} />,
    }),
    column("edition", "Edition", 100, { centered: true }),
    column("code", "Billing Code", 160, {
      centered: true,
      fullTitle: "AWS billing code",
      cell: ({ code, server }) => (
        <span
          className="font-mono text-xs"
          title={server.license.usageOperation.label}
        >
          {code}
        </span>
      ),
    }),
    column("paidBy", "Paid By", 95, { centered: true }),
    column("cores", "Cores", 75, { centered: true }),
    column("memoryGb", "Mem", 75, {
      centered: true,
      fullTitle: "Memory (GB)",
      cell: ({ edition, memoryGb }) => {
        // Standard uses 128 GB at most, so past that memory is wasted on
        // Standard and a reason to stay on Enterprise.
        const over = memoryGb > standardLimits.memoryGb
        return (
          <span
            className={cn(
              "tabular-nums",
              over && edition === "Standard" && "text-warning-foreground"
            )}
            title={
              over
                ? edition === "Standard"
                  ? `Standard uses ${standardLimits.memoryGb} GB at most; the rest is wasted`
                  : `Over Standard's ${standardLimits.memoryGb} GB limit, so it needs Enterprise`
                : undefined
            }
          >
            {memoryGb} GB
          </span>
        )
      },
    }),
    column("monthly", "Monthly", 100, {
      centered: true,
      fullTitle: "SQL Server cost per month",
      cell: ({ monthly }) => (
        <span className="tabular-nums">{formatMoney(monthly)}</span>
      ),
    }),
    column("savings", "Savings", 100, {
      centered: true,
      fullTitle: "Biggest saving per month",
      cell: ({ savings }) =>
        savings > 0 ? (
          <span className="font-medium tabular-nums">
            {formatMoney(savings)}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    }),
  ]
}

const phoneColumns = ["name", "status", "savings"]

const filters: GridFilter<LicenseRow>[] = [
  { key: "status", title: "Status", value: ({ status }) => status },
  {
    key: "environment",
    title: "Environment",
    value: ({ environment }) => environment,
  },
  { key: "edition", title: "Edition", value: ({ edition }) => edition },
  { key: "paidBy", title: "Paid By", value: ({ paidBy }) => paidBy },
]

function ServersTab({ rows, pathOf }: { rows: LicenseRow[]; pathOf: PathOf }) {
  const navigate = useNavigate()
  const columns = useMemo(() => licenseColumns(pathOf), [pathOf])
  const grid = useGrid({
    data: rows,
    columns,
    getRowId: ({ id }) => id,
    filters,
    phoneColumns,
    sorting: [
      { id: "status", desc: true },
      { id: "savings", desc: true },
    ],
    pinStart: ["name"],
  })
  return (
    <GridCard
      {...grid.cardProps}
      noun="servers"
      autoWidth
      onRowClick={(row) => navigate(pathOf(row))}
    />
  )
}

function OverviewTab({
  summary,
  pathOf,
}: {
  summary: LicenseSummary
  pathOf: PathOf
}) {
  const underLicensed = summary.rows.filter(
    ({ status }) => status === "Under-licensed"
  )
  const withSavings = summary.rows.filter(
    ({ status }) => status === "Savings opportunity"
  )
  // Each server's biggest saving, since one server's savings overlap.
  const savings = summary.rows.reduce((sum, row) => sum + row.savings, 0)
  const compliance = Object.entries(ownedCores).map(([edition, owned]) => ({
    edition,
    owned,
    inUse: summary.ownInUse[edition],
    balance: owned - summary.ownInUse[edition],
  }))
  // Each kind of saving across servers; one server counts once per kind.
  const byKind = Object.values(
    summary.rows
      .flatMap(({ findings }) => findings)
      .reduce<
        Record<string, { kind: SavingKind; servers: number; monthly: number }>
      >((kinds, { kind, monthly }) => {
        const entry = (kinds[kind] ??= { kind, servers: 0, monthly: 0 })
        entry.servers++
        entry.monthly += monthly
        return kinds
      }, {})
  ).sort((a, b) => b.monthly - a.monthly)

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Cores licensed"
          icon={CpuIcon}
          value={(
            summary.cores.Enterprise + summary.cores.Standard
          ).toLocaleString()}
          detail={`Enterprise ${summary.cores.Enterprise} · Standard ${summary.cores.Standard} · ${plural(summary.developerServers, "Developer server")} free`}
        />
        <StatTile
          label="Monthly cost"
          icon={WalletIcon}
          value={formatMoney(summary.monthly.included + summary.monthly.own)}
          detail={`AWS ${formatMoney(summary.monthly.included)} · Software Assurance ${formatMoney(summary.monthly.own)}`}
        />
        <StatTile
          label="Under-licensed"
          icon={ShieldAlertIcon}
          value={plural(underLicensed.length, "server")}
          detail={
            underLicensed.length > 0
              ? "Running a higher edition than they're billed for"
              : "Every server is billed for its edition"
          }
        />
        <StatTile
          label="Monthly savings opportunity"
          icon={PiggyBankIcon}
          value={formatMoney(savings)}
          detail={`${plural(withSavings.length, "server")} with opportunities`}
        />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <SummaryCard
            title="AWS billing codes"
            icon={ReceiptTextIcon}
            description="The usage operation each instance was launched with, which sets what AWS bills. Codes without SQL Server mean your own license (its Software Assurance is the cost shown) or Developer."
          >
            <SimpleTable
              rows={summary.codes}
              rowKey={({ operation }) => operation.code}
              columns={[
                {
                  header: "Code",
                  cell: ({ operation }) => (
                    <span className="font-mono text-xs">{operation.code}</span>
                  ),
                },
                {
                  header: "Billed as",
                  cell: ({ operation }) => operation.label,
                },
                { header: "Servers", cell: ({ servers }) => servers },
                {
                  header: "Monthly",
                  cell: ({ monthly }) => formatMoney(monthly),
                },
              ]}
            />
          </SummaryCard>
          <SummaryCard
            title="Savings opportunities"
            icon={PiggyBankIcon}
            description="Each kind of saving across your servers. A server can have more than one, so they overlap."
          >
            {byKind.length === 0 ? (
              <p className="text-muted-foreground">No savings found.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {byKind.map(({ kind, servers, monthly }) => (
                  <li key={kind} className="flex items-center gap-3">
                    <IconChip icon={opportunityIcons[kind]} />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex items-baseline justify-between gap-4">
                        <span>
                          {kind}
                          <span className="text-xs text-muted-foreground">
                            {" "}
                            · {plural(servers, "server")}
                          </span>
                        </span>
                        <span className="shrink-0 font-medium tabular-nums">
                          {formatMoney(monthly)}
                          <span className="text-xs font-normal text-muted-foreground">
                            {" "}
                            per month
                          </span>
                        </span>
                      </div>
                      <MeterBar
                        label={`${kind} savings`}
                        value={monthly}
                        max={byKind[0].monthly}
                        tone="success"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SummaryCard>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <SummaryCard
            title="BYOL"
            icon={KeyRoundIcon}
            description="Core licenses you own with Software Assurance, against the cores your servers use. Passive secondaries don't count."
          >
            <ul className="flex flex-col gap-5">
              {compliance.map(({ edition, owned, inUse, balance }) => (
                <li key={edition} className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="font-medium">{edition}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {inUse} of {owned} cores in use
                    </span>
                  </div>
                  <MeterBar
                    label={`${edition} cores in use`}
                    value={inUse}
                    max={owned}
                    // Red when you're short, green when there are spare
                    // cores; the icon below carries the warning.
                    tone={balance < 0 ? "destructive" : "success"}
                  />
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {balance < 0 ? (
                      <TriangleAlertIcon className="size-3.5 text-destructive" />
                    ) : (
                      <CircleCheckIcon className="size-3.5" />
                    )}
                    {balance < 0
                      ? `${-balance} cores short: buy more or move servers to license included`
                      : `${balance} cores spare`}
                  </span>
                </li>
              ))}
            </ul>
          </SummaryCard>
          <SummaryCard
            title="Under-licensed"
            icon={ShieldAlertIcon}
            description="Running a higher SQL Server edition than the instance is billed for. Fix the billing code or cover it with BYOL."
          >
            {underLicensed.length === 0 ? (
              <p className="flex items-center gap-2 text-muted-foreground">
                <CircleCheckIcon className="size-4" />
                None found.
              </p>
            ) : (
              <ul className="flex flex-col divide-y">
                {underLicensed.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-2 first:pt-0 last:pb-0"
                  >
                    <CellLink to={pathOf(row)}>{row.name}</CellLink>
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      Runs
                      <Badge variant="neutral-light" size="xs">
                        {row.edition}
                      </Badge>
                      billed as
                      <Badge variant="neutral-light" size="xs">
                        {row.server.license.billedEdition}
                      </Badge>
                      <span className="sr-only">({row.code})</span>
                    </span>
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">
                      +{formatMoney(row.risk!.monthly)} per month to fix
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SummaryCard>
        </div>
      </div>
    </div>
  )
}

// SQL Server licenses: where each server stands, what it costs, and what
// could change.
export default function LicensingPage({ platform }: { platform: Platform }) {
  // In the address, so a link can open the Servers tab.
  const [params, setParams] = useSearchParams()
  const view = params.get("view") === "servers" ? "servers" : "overview"
  const summary = useMemo(() => licenseSummary(platform), [platform])
  const pathOf = useCallback(
    (row: LicenseRow) => serverPath(platform, row.name, "licensing"),
    [platform]
  )

  return (
    <>
      <PageHeader title="Licensing" />
      <Tabs
        value={view}
        onValueChange={(value) =>
          setParams(value === "servers" ? { view: value } : {}, {
            replace: true,
          })
        }
        className="gap-4"
      >
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="servers">Servers</TabsTrigger>
        </TabsList>
        {/* The keys start fresh when switching platforms. */}
        <TabsContent value="overview">
          <OverviewTab summary={summary} pathOf={pathOf} />
        </TabsContent>
        <TabsContent value="servers">
          <ServersTab key={platform} rows={summary.rows} pathOf={pathOf} />
        </TabsContent>
      </Tabs>
    </>
  )
}
