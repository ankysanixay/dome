import type { ReactNode } from "react"
import { startOfToday } from "date-fns"
import {
  BuildingIcon,
  MailIcon,
  PhoneIcon,
  SearchXIcon,
  UserIcon,
} from "lucide-react"
import { useParams } from "react-router-dom"

import { ActivityLog } from "@/components/activity-log"
import { ContactLink } from "@/components/contact-link"
import { EmptyState } from "@/components/empty-state"
import { PageHeader, type Crumb } from "@/components/page-header"
import { PersonAvatar } from "@/components/person"
import { PersonStatus } from "@/components/person-status"
import { TeamsActions } from "@/components/teams-actions"
import { SummaryCard, SummaryList, SummaryRow } from "@/components/summary-card"
import { formatDayRange, formatTime, timeAgo } from "@/lib/dates"
import { navPage } from "@/lib/navigation"
import { platformActivity, teamActivity } from "@/mocks/activity"
import { findPersonById } from "@/mocks/people"
import {
  changes,
  onCallWeeks,
  ptoEntries,
  useAnnouncements,
} from "@/mocks/team"
import { ChangeLink } from "@/pages/team/change-link"
import { TextLink } from "@/pages/platform/inventory/object-page"

const contactsCrumb: Crumb = { label: "Contacts", to: "/contacts" }

// A card's icon and color, the same as its page's in the sidebar.
const cardStyle = (title: string) => {
  const { icon, tone } = navPage("Team", title)
  return { icon, tone }
}

// A row for a card with nothing to list.
function NoneRow({ children }: { children: ReactNode }) {
  return <li className="text-sm text-muted-foreground">{children}</li>
}

// One person: how to reach them, then their on-call weeks, time off,
// changes, announcements and what they've done in DOME. Opened from their
// name anywhere in the portal, by their Entra object ID.
export default function ProfilePage() {
  const { id = "" } = useParams()
  const person = findPersonById(id)
  const announcements = useAnnouncements()

  if (!person) {
    return (
      <>
        <PageHeader section="Team" crumbs={[contactsCrumb]} title="Not found" />
        <EmptyState icon={SearchXIcon} title="No one with that ID">
          They may have left the directory.{" "}
          <TextLink to="/contacts">Back to Contacts</TextLink>
        </EmptyState>
      </>
    )
  }

  const { name } = person
  const today = startOfToday()
  const onCall = onCallWeeks.flatMap((week) =>
    week.primaryId === id
      ? [{ ...week, role: "Primary" }]
      : week.secondaryId === id
        ? [{ ...week, role: "Secondary" }]
        : []
  )
  const pto = ptoEntries
    .filter((entry) => entry.personId === id && entry.end >= today)
    .sort((a, b) => a.start.getTime() - b.start.getTime())
  const owned = changes.filter(
    (change) => change.ownerId === id && change.end >= new Date()
  )
  const posts = announcements.filter(({ authorId }) => authorId === id)
  const activity = [...teamActivity, ...platformActivity("SQL Server")].filter(
    (entry) => entry.personId === id
  )

  return (
    <>
      <PageHeader
        section="Team"
        crumbs={[contactsCrumb]}
        title={name}
        status={<PersonStatus id={id} />}
      />
      {/* Two columns rather than a grid, so short cards don't leave gaps. */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <SummaryCard title="Contact" icon={UserIcon} tone="indigo">
            <div className="flex items-center gap-3">
              <PersonAvatar name={name} size="lg" />
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-semibold">{name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {person.title}
                </span>
              </div>
            </div>
            <ul className="flex flex-col gap-2">
              <li className="flex items-center gap-2">
                <BuildingIcon className="size-4 shrink-0 text-muted-foreground" />
                {person.department}
              </li>
              <li className="flex items-center gap-2">
                <PhoneIcon className="size-4 shrink-0 text-muted-foreground" />
                <ContactLink type="tel" value={person.phone} />
              </li>
              <li className="flex min-w-0 items-center gap-2">
                <MailIcon className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate">
                  <ContactLink type="mailto" value={person.email} />
                </span>
              </li>
            </ul>
            <TeamsActions email={person.email} name={name} />
          </SummaryCard>

          <SummaryCard
            title="Upcoming changes"
            path="/change-calendar"
            {...cardStyle("Change calendar")}
          >
            <SummaryList>
              {owned.length ? (
                owned.map(({ id, number, link, title, target, start }) => (
                  <SummaryRow
                    key={id}
                    label={
                      <span className="flex min-w-0 flex-col">
                        <ChangeLink number={number} link={link} />
                        <span className="truncate text-xs text-muted-foreground">
                          {title} · {target}
                        </span>
                      </span>
                    }
                    detail={
                      <span className="whitespace-nowrap">
                        {formatTime(start)}
                      </span>
                    }
                  />
                ))
              ) : (
                <NoneRow>No changes coming up</NoneRow>
              )}
            </SummaryList>
          </SummaryCard>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <SummaryCard
            title="On-call"
            path="/on-call"
            {...cardStyle("On-call")}
          >
            <SummaryList>
              {onCall.length ? (
                onCall.map(({ start, end, role }) => (
                  <SummaryRow
                    key={start.getTime()}
                    label={formatDayRange(start, end)}
                    detail={role}
                  />
                ))
              ) : (
                <NoneRow>No on-call weeks coming up</NoneRow>
              )}
            </SummaryList>
          </SummaryCard>

          <SummaryCard
            title="Upcoming PTO"
            path="/pto-calendar"
            {...cardStyle("PTO calendar")}
          >
            <SummaryList>
              {pto.length ? (
                pto.map(({ id, start, end }) => (
                  <SummaryRow
                    key={id}
                    label={formatDayRange(start, end)}
                    detail={`${Math.round((end.getTime() - start.getTime()) / 864e5) + 1} days`}
                  />
                ))
              ) : (
                <NoneRow>No time off coming up</NoneRow>
              )}
            </SummaryList>
          </SummaryCard>

          <SummaryCard
            title="Announcements"
            path="/announcements"
            {...cardStyle("Announcements")}
          >
            <SummaryList>
              {posts.length ? (
                posts.map(({ id, title, date }) => (
                  <SummaryRow
                    key={id}
                    label={<span className="font-medium">{title}</span>}
                    detail={
                      <span className="whitespace-nowrap">{timeAgo(date)}</span>
                    }
                  />
                ))
              ) : (
                <NoneRow>No announcements</NoneRow>
              )}
            </SummaryList>
          </SummaryCard>
        </div>
      </div>
      <section
        aria-labelledby="activity-heading"
        className="flex flex-col gap-3"
      >
        <h2 id="activity-heading" className="text-base font-semibold">
          Recent activity
        </h2>
        <ActivityLog entries={activity} showPerson={false} />
      </section>
    </>
  )
}
