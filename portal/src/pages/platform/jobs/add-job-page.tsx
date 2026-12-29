import { SearchXIcon } from "lucide-react"
import { useMemo } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { toast } from "sonner"

import { DetailSection } from "@/components/detail-section"
import { EmptyState } from "@/components/empty-state"
import { EnvBadge } from "@/components/grid/cells"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/reui/badge"
import { Button } from "@/components/ui/button"
import { plural } from "@/lib/format"
import { instancePath, navPage } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { addJob } from "@/mocks/job-assignments"
import { supportsVersion } from "@/mocks/job-library"
import { useInventory } from "@/mocks/inventory"
import type { Platform } from "@/mocks/platforms"
import { TextLink } from "@/pages/platform/inventory/object-page"
import { JobFields } from "@/pages/platform/jobs/job-fields"
import { useJobChoice } from "@/pages/platform/jobs/use-job-choice"

// Adds one library job to many servers at once. The servers come from the
// selection on the Jobs page's Servers tab, in the address.
export default function AddJobPage({ platform }: { platform: Platform }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const items = useInventory(platform)
  const servers = useMemo(() => {
    const names = new Set(params.get("servers")?.split(",") ?? [])
    return items.filter(({ name }) => names.has(name))
  }, [params, items])
  const noun = platform === "Snowflake" ? "account" : "server"
  const jobs = navPage(platform, "Jobs")
  const back = `${jobs.path}?view=servers`
  const choice = useJobChoice(platform, servers)
  const { definition, schedule } = choice
  // A job only goes on servers whose version it supports.
  const fits = definition
    ? servers.filter(({ version }) => supportsVersion(definition, version))
    : []
  const skipped = servers.length - fits.length

  function add() {
    if (!definition) return
    const result = addJob(
      platform,
      fits,
      definition,
      schedule.trim(),
      choice.name.trim()
    )
    toast.success(
      `Added ${definition.name} to ${plural(result.added, noun)}`,
      result.replaced || skipped
        ? {
            description: [
              result.replaced &&
                `Replaced the ${definition.type} job on ${plural(result.replaced, noun)}.`,
              skipped && `Skipped ${skipped} on versions it doesn't support.`,
            ]
              .filter(Boolean)
              .join(" "),
          }
        : undefined
    )
    navigate(back)
  }

  const header = (
    <PageHeader
      crumbs={[{ label: "Jobs", to: back }]}
      title="Add a job"
      subtitle={
        servers.length
          ? `To ${plural(servers.length, `selected ${noun}`)}. A ${noun} already running a job of the same type gets this one instead.`
          : undefined
      }
    />
  )

  if (!servers.length) {
    return (
      <>
        {header}
        <EmptyState icon={SearchXIcon} title={`No ${noun}s selected`}>
          Pick them on the {noun === "server" ? "Servers" : "Accounts"} tab
          first. <TextLink to={back}>Back to Jobs</TextLink>
        </EmptyState>
      </>
    )
  }

  return (
    <>
      {header}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <DetailSection title="Job">
          <JobFields choice={choice} servers={servers} idPrefix="add-job" />
          {skipped > 0 && (
            <p className="text-xs text-muted-foreground">
              {plural(skipped, noun)} run a version this job doesn't support, so
              they'll be skipped.
            </p>
          )}
          <div className="flex justify-end gap-2 border-t pt-3">
            <Button variant="outline" onClick={() => navigate(back)}>
              Cancel
            </Button>
            <Button disabled={!fits.length || !schedule.trim()} onClick={add}>
              Add to {plural(fits.length, noun)}
            </Button>
          </div>
        </DetailSection>
        <DetailSection
          title={noun === "server" ? "Servers" : "Accounts"}
          aside={
            <span className="text-xs text-muted-foreground">
              {definition
                ? `${fits.length} of ${servers.length} can run it`
                : `${servers.length} selected`}
            </span>
          }
        >
          <ul className="flex flex-col divide-y text-xs">
            {servers.map((server) => {
              const skip =
                definition && !supportsVersion(definition, server.version)
              return (
                <li
                  key={server.name}
                  className="flex items-center gap-2 py-1.5 first:pt-0 last:pb-0"
                >
                  <TextLink
                    to={instancePath(platform, server.name, "jobs")}
                    className={cn(skip && "text-muted-foreground")}
                  >
                    {server.name}
                  </TextLink>
                  <span className="text-muted-foreground">
                    {server.version}
                  </span>
                  <EnvBadge environment={server.environment} />
                  {skip && (
                    <Badge
                      variant="neutral-light"
                      size="sm"
                      className="ml-auto"
                    >
                      Skipped
                    </Badge>
                  )}
                </li>
              )
            })}
          </ul>
        </DetailSection>
      </div>
    </>
  )
}
