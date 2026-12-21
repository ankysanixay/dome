import { ActivityLog } from "@/components/activity-log"
import { PageHeader } from "@/components/page-header"
import { platformActivity } from "@/mocks/activity"
import type { Platform } from "@/mocks/platforms"

// Who added, changed or retired a platform's servers, jobs and scripts.
export default function PlatformActivityPage({
  platform,
}: {
  platform: Platform
}) {
  return (
    <>
      <PageHeader section={platform} title="Activity" />
      {/* The key starts the grid fresh when switching platforms. */}
      <ActivityLog key={platform} entries={platformActivity(platform)} />
    </>
  )
}
