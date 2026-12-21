import { CircleCheckIcon, CircleXIcon, ClockAlertIcon } from "lucide-react"
import { useCallback, useMemo } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"

import { MeterBar } from "@/components/meter-bar"
import { PageHeader } from "@/components/page-header"
import { StatTile } from "@/components/stat-tile"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { plural } from "@/lib/format"
import { instancePath, navPage } from "@/lib/navigation"
import type { Platform } from "@/mocks/platforms"
import { jobActivity } from "@/mocks/job-runs"
import type { JobStatus } from "@/mocks/jobs"
import { ActivityGrid } from "@/pages/platform/jobs/activity-grid"
import { ServersGrid } from "@/pages/platform/jobs/servers-grid"

// Every job on a platform: what ran, and which jobs each server runs.
// The latest result of every job, as tiles over the tabs.
function JobTiles({ platform }: { platform: Platform }) {
  const page = navPage(platform, "Jobs")
  const counts = useMemo(() => {
    const runs = jobActivity(platform)
    const by = (status: JobStatus) =>
      runs.filter((run) => run.status === status).length
    return {
      total: runs.length,
      servers: new Set(runs.map(({ instance }) => instance)).size,
      succeeded: by("Succeeded"),
      failed: by("Failed"),
      overdue: by("Overdue"),
      running: by("Running"),
    }
  }, [platform])
  const rate = Math.round((counts.succeeded / Math.max(1, counts.total)) * 100)
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatTile
        label="Jobs"
        icon={page.icon}
        tone={page.tone}
        value={counts.total.toLocaleString()}
        detail={`On ${plural(counts.servers, platform === "Snowflake" ? "account" : "server")}`}
      />
      <StatTile
        label="Succeeded"
        icon={CircleCheckIcon}
        tone="success"
        value={`${rate}%`}
        detail={`${counts.succeeded.toLocaleString()} of ${counts.total.toLocaleString()} last runs`}
      >
        <MeterBar value={counts.succeeded} max={counts.total} tone="success" />
      </StatTile>
      <StatTile
        label="Failed"
        icon={CircleXIcon}
        tone={counts.failed ? "destructive" : "success"}
        value={String(counts.failed)}
        detail={counts.failed ? "Last run failed" : "Nothing failed"}
      />
      <StatTile
        label="Overdue or running"
        icon={ClockAlertIcon}
        tone={counts.overdue ? "warning" : "sky"}
        value={String(counts.overdue + counts.running)}
        detail={`${counts.overdue} overdue, ${counts.running} running`}
      />
    </div>
  )
}

export default function JobsPage({ platform }: { platform: Platform }) {
  // In the address, so a link can open the Servers tab.
  const [params, setParams] = useSearchParams()
  const view = params.get("view") === "servers" ? "servers" : "activity"
  const navigate = useNavigate()

  // Both tabs open the instance's Jobs tab.
  const openServer = useCallback(
    (name: string) => navigate(instancePath(platform, name, "jobs")),
    [platform, navigate]
  )

  return (
    <>
      <PageHeader section={platform} title="Jobs" />
      <JobTiles platform={platform} />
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
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="servers">
            {platform === "Snowflake" ? "Accounts" : "Servers"}
          </TabsTrigger>
        </TabsList>
        {/* The keys start fresh when switching platforms. */}
        <TabsContent value="activity">
          <ActivityGrid key={platform} platform={platform} />
        </TabsContent>
        <TabsContent value="servers">
          <ServersGrid
            key={platform}
            platform={platform}
            onOpenServer={openServer}
          />
        </TabsContent>
      </Tabs>
    </>
  )
}
