import { ActivityLog } from "@/components/activity-log"
import { PageHeader } from "@/components/page-header"
import { teamActivity } from "@/mocks/activity"

// Changes to the team pages: announcements, on-call, PTO, contacts and
// after-hours work.
export default function TeamActivityPage() {
  return (
    <>
      <PageHeader section="Admin" title="Activity" />
      <ActivityLog entries={teamActivity} />
    </>
  )
}
