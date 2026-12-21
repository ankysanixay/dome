import { format, startOfToday } from "date-fns"
import { ArrowRightIcon } from "lucide-react"
import { Link } from "react-router-dom"

import { PageHeader } from "@/components/page-header"
import { IconChip } from "@/components/icon-chip"
import { SummaryCard, SummaryList, SummaryRow } from "@/components/summary-card"
import { PersonPopover } from "@/components/person-popover"
import { AnnouncementCard } from "@/pages/team/announcement-post"
import { ChangeLink } from "@/pages/team/change-link"
import { formatDayRange } from "@/lib/dates"
import { navPage } from "@/lib/navigation"
import {
  changes,
  isExpired,
  onCallWeeks,
  ptoEntries,
  useAnnouncements,
} from "@/mocks/team"
import { personName } from "@/mocks/people"

// A card's icon and color, the same as its page's in the sidebar.
const cardStyle = (title: string) => {
  const { icon, tone } = navPage("Team", title)
  return { icon, tone }
}

// PTO that hasn't ended, soonest first.
const upcomingPto = ptoEntries
  .filter(({ end }) => end >= startOfToday())
  .sort((a, b) => a.start.getTime() - b.start.getTime())
  .slice(0, 4)

// Changes that haven't finished, soonest first.
const upcomingChanges = changes
  .filter(({ end }) => end >= new Date())
  .slice(0, 3)

export function TeamDashboardPage() {
  const onCall = onCallWeeks[0]
  const announcements = useAnnouncements().filter((item) => !isExpired(item))

  return (
    <>
      <PageHeader section="Team" title="Dashboard" />
      {/* Two columns rather than a grid, so short cards don't leave gaps. */}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <section
            aria-labelledby="announcements-heading"
            className="flex flex-col gap-3"
          >
            <div className="flex items-center gap-3">
              <IconChip {...cardStyle("Announcements")} />
              <h2
                id="announcements-heading"
                className="flex-1 text-base font-semibold"
              >
                Announcements
              </h2>
              <Link
                to="/announcements"
                aria-label="View all: Announcements"
                className="relative flex items-center gap-1 text-xs font-medium text-primary hover:underline pointer-coarse:after:absolute pointer-coarse:after:-inset-3"
              >
                View all
                <ArrowRightIcon className="size-3.5" />
              </Link>
            </div>
            {announcements.slice(0, 3).map((announcement) => (
              <AnnouncementCard
                key={announcement.id}
                announcement={announcement}
                compact
              />
            ))}
          </section>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <SummaryCard
            title="On-call"
            path="/on-call"
            {...cardStyle("On-call")}
          >
            <SummaryList>
              <SummaryRow
                label={<PersonPopover id={onCall.primaryId} />}
                detail="Primary"
              />
              <SummaryRow
                label={<PersonPopover id={onCall.secondaryId} />}
                detail="Secondary"
              />
              <SummaryRow
                label="This week"
                detail={formatDayRange(onCall.start, onCall.end)}
              />
            </SummaryList>
          </SummaryCard>

          <SummaryCard
            title="Upcoming PTO"
            path="/pto-calendar"
            {...cardStyle("PTO calendar")}
          >
            <SummaryList>
              {upcomingPto.map(({ id, personId, start, end }) => (
                <SummaryRow
                  key={id}
                  label={<PersonPopover id={personId} />}
                  detail={formatDayRange(start, end)}
                />
              ))}
            </SummaryList>
          </SummaryCard>

          <SummaryCard
            title="Upcoming changes"
            path="/change-calendar"
            {...cardStyle("Change calendar")}
          >
            <SummaryList>
              {upcomingChanges.map(
                ({ id, number, link, title, ownerId, start }) => (
                  <SummaryRow
                    key={id}
                    label={
                      <span className="flex min-w-0 flex-col">
                        <ChangeLink number={number} link={link} />
                        <span className="truncate text-xs text-muted-foreground">
                          {title} ·{" "}
                          <PersonPopover id={ownerId}>
                            <span data-slot="person-name">
                              {personName(ownerId)}
                            </span>
                          </PersonPopover>
                        </span>
                      </span>
                    }
                    detail={format(start, "MMM d, h:mm a")}
                  />
                )
              )}
            </SummaryList>
          </SummaryCard>
        </div>
      </div>
    </>
  )
}
