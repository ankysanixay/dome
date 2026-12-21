import { addDays } from "date-fns"
import { CalendarClockIcon, PhoneCallIcon } from "lucide-react"

import { ContactLink } from "@/components/contact-link"
import { PageHeader } from "@/components/page-header"
import { SimpleTable } from "@/components/simple-table"
import { TeamCalendar } from "@/components/team-calendar"
import { Badge } from "@/components/reui/badge"
import { StatTile } from "@/components/stat-tile"
import { SummaryCard } from "@/components/summary-card"
import { Person } from "@/components/person"
import { PersonPopover } from "@/components/person-popover"
import { formatDayRange } from "@/lib/dates"
import { navPage } from "@/lib/navigation"
import { onCallWeeks } from "@/mocks/team"
import { findPersonById, personName } from "@/mocks/people"

const shifts = onCallWeeks.flatMap(({ start, end, primaryId, secondaryId }) =>
  [
    { role: "Primary", name: personName(primaryId), color: "var(--primary)" },
    {
      role: "Secondary",
      name: personName(secondaryId),
      color: "var(--neutral)",
    },
  ].map(({ role, name, color }) => ({
    id: `${role}-${start.getTime()}`,
    title: `${role}: ${name}`,
    start,
    // The calendar treats the end as exclusive.
    end: addDays(end, 1),
    allDay: true,
    color,
  }))
)

const current = onCallWeeks[0]
const people = [
  { label: "Primary", personId: current.primaryId, tone: "rose" as const },
  { label: "Secondary", personId: current.secondaryId, tone: "muted" as const },
].map((person) => ({
  ...person,
  phone: findPersonById(person.personId)?.phone,
}))

export default function OnCallPage() {
  return (
    <>
      <PageHeader section="Team" title="On-call" />
      <div className="grid gap-4 md:grid-cols-2">
        {people.map(({ label, personId, phone, tone }) => (
          <StatTile
            key={label}
            label={`${label}, on call now`}
            icon={PhoneCallIcon}
            tone={tone}
            value={
              <PersonPopover id={personId}>
                <Person name={personName(personId)} size="lg" />
              </PersonPopover>
            }
            detail={
              phone ? (
                <ContactLink type="tel" value={phone} />
              ) : (
                "No phone number"
              )
            }
          />
        ))}
      </div>
      {/* Shifts run Monday to Sunday, so each fits on one row. */}
      <TeamCalendar events={shifts} weekStartsOn={1} />
      <SummaryCard
        title="Schedule"
        icon={CalendarClockIcon}
        tone={navPage("Team", "On-call").tone}
      >
        <SimpleTable
          rows={onCallWeeks}
          rowKey={({ start }) => start.getTime()}
          columns={[
            {
              header: "Week",
              cell: (week) => (
                <span className="flex items-center gap-2">
                  {formatDayRange(week.start, week.end)}
                  {week === current && (
                    <Badge variant="primary-light" size="sm">
                      Now
                    </Badge>
                  )}
                </span>
              ),
            },
            {
              header: "Primary",
              cell: ({ primaryId }) => <PersonPopover id={primaryId} />,
            },
            {
              header: "Secondary",
              cell: ({ secondaryId }) => <PersonPopover id={secondaryId} />,
            },
          ]}
        />
      </SummaryCard>
    </>
  )
}
