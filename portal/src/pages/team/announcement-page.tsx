import { CheckIcon, SearchXIcon, UsersIcon } from "lucide-react"
import { useParams } from "react-router-dom"

import { EmptyState } from "@/components/empty-state"
import { PageHeader, type Crumb } from "@/components/page-header"
import { PagedList } from "@/components/paged-list"
import { PersonPopover } from "@/components/person-popover"
import { Badge } from "@/components/reui/badge"
import { SummaryCard, SummaryList, SummaryRow } from "@/components/summary-card"
import { Button } from "@/components/ui/button"
import { currentUser, teamMembers } from "@/mocks/people"
import { acknowledge, isExpired, useAnnouncements } from "@/mocks/team"
import { AnnouncementCard } from "@/pages/team/announcement-post"
import { TextLink } from "@/pages/platform/inventory/object-page"

const announcementsCrumb: Crumb = {
  label: "Announcements",
  to: "/announcements",
}

// One announcement in full. When it asks the team to acknowledge it, the
// user can do so here, and everyone's progress is listed beside it.
export default function AnnouncementPage() {
  const { id = "" } = useParams()
  const announcement = useAnnouncements().find((item) => item.id === id)

  if (!announcement) {
    return (
      <>
        <PageHeader crumbs={[announcementsCrumb]} title="Not found" />
        <EmptyState icon={SearchXIcon} title="No such announcement">
          It may have been deleted.{" "}
          <TextLink to="/announcements">Back to Announcements</TextLink>
        </EmptyState>
      </>
    )
  }

  const asks = announcement.needsAck && !isExpired(announcement)
  const done = announcement.readBy.includes(currentUser.id)

  return (
    <>
      <PageHeader crumbs={[announcementsCrumb]} title={announcement.title}>
        {asks &&
          (done ? (
            <Badge variant="success-light" size="lg">
              <CheckIcon />
              You acknowledged it
            </Badge>
          ) : (
            <Button
              onClick={() => acknowledge(announcement.id, currentUser.id)}
            >
              <CheckIcon />
              Acknowledge
            </Button>
          ))}
      </PageHeader>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <AnnouncementCard
          announcement={announcement}
          headline="none"
          receipts={false}
        />
        {announcement.needsAck && (
          <SummaryCard
            title={`Acknowledged by ${announcement.readBy.length} of ${teamMembers.length}`}
            icon={UsersIcon}
          >
            <PagedList items={teamMembers}>
              {(page) => (
                <SummaryList>
                  {page.map(({ id: personId }) => {
                    const acked = announcement.readBy.includes(personId)
                    return (
                      <SummaryRow
                        key={personId}
                        label={<PersonPopover id={personId} />}
                        detail={
                          acked ? (
                            <Badge variant="success-light" size="sm">
                              Acknowledged
                            </Badge>
                          ) : (
                            <Badge variant="neutral-light" size="sm">
                              Waiting
                            </Badge>
                          )
                        }
                      />
                    )
                  })}
                </SummaryList>
              )}
            </PagedList>
          </SummaryCard>
        )}
      </div>
    </>
  )
}
