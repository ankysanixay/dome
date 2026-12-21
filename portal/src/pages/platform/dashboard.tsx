import { PageHeader } from "@/components/page-header"
import type { Platform } from "@/mocks/platforms"
import { ServerHealth } from "@/pages/platform/health/server-health"

// Every server's health at a glance, problems first: a tile per area that
// filters the table, and a table whose cells open the detail.
export default function DashboardPage({ platform }: { platform: Platform }) {
  return (
    <>
      <PageHeader section={platform} title="Dashboard" />
      {/* The key starts fresh when switching platforms. */}
      <ServerHealth key={platform} platform={platform} />
    </>
  )
}
