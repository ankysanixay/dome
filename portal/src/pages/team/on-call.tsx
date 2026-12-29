import { addDays } from "date-fns"
import { CalendarClockIcon } from "lucide-react"

import { ContactLink } from "@/components/contact-link"
import { PageHeader } from "@/components/page-header"
import { SimpleTable } from "@/components/simple-table"
import { TeamCalendar } from "@/components/team-calendar"
import { Badge } from "@/components/reui/badge"
import { SummaryCard, SummaryList, SummaryRow } from "@/components/summary-card"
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

const onCallStyle = { icon: navPage("Team", "On-call").icon }

const current = onCallWeeks[0]
const people = [
  { label: "Primary", personId: current.primaryId },
  { label: "Secondary", personId: current.secondaryId },
].map((person) => ({
  ...person,
  phone: findPersonById(person.personId)?.phone,
}))

export default function OnCallPage() {
  return (
    <>
      <PageHeader title="On-call" />
      <SummaryCard title="On call now" {...onCallStyle}>
        <SummaryList>
          {people.map(({ label, personId, phone }) => (
            <SummaryRow
              key={label}
              label={<PersonPopover id={personId} />}
              detail={
                <span className="flex flex-col items-end">
                  <span className="text-foreground">{label}</span>
                  {phone ? (
                    <ContactLink type="tel" value={phone} />
                  ) : (
                    "No phone number"
                  )}
                </span>
              }
            />
          ))}
        </SummaryList>
      </SummaryCard>
      {/* Shifts run Monday to Sunday, so each fits on one row. */}
      <TeamCalendar events={shifts} weekStartsOn={1} {...onCallStyle} />
      <SummaryCard title="Schedule" icon={CalendarClockIcon}>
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
