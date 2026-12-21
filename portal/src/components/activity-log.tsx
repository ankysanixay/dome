import { gridColumn } from "@/components/grid/column"
import { GridCard } from "@/components/grid/grid-card"
import { useGrid, type GridFilter } from "@/components/grid/use-grid"
import { Person } from "@/components/person"
import { PersonPopover } from "@/components/person-popover"
import { personName } from "@/mocks/people"
import { formatTime } from "@/lib/dates"
import type { ActivityEntry } from "@/mocks/activity"

const columns = [
  gridColumn<ActivityEntry>("time", "When", 150, {
    cell: ({ time }) => (
      <span className="text-muted-foreground tabular-nums">
        {formatTime(time)}
      </span>
    ),
  }),
  {
    // Sorted and searched by name.
    ...gridColumn<ActivityEntry>("personId", "Who", 130, {
      cell: ({ personId }) => (
        <PersonPopover id={personId}>
          <Person name={personName(personId)} inline className="font-medium">
            <span data-slot="person-name">{personName(personId)}</span>
          </Person>
        </PersonPopover>
      ),
    }),
    accessorFn: ({ personId }: ActivityEntry) => personName(personId),
  },
  gridColumn<ActivityEntry>("action", "Action", 210),
  gridColumn<ActivityEntry>("target", "Target", 230),
  gridColumn<ActivityEntry>("detail", "Details", 300),
]

const filters: GridFilter<ActivityEntry>[] = [
  {
    key: "person",
    title: "Who",
    value: ({ personId }) => personName(personId),
  },
  { key: "action", title: "Action", value: ({ action }) => action },
]

const personColumns = columns.filter(({ id }) => id !== "personId")
const personFilters = filters.filter(({ key }) => key !== "person")

// Who changed what, newest first, with search and filters. On a person's
// profile, everything is theirs, so the Who column and filter go.
export function ActivityLog({
  entries,
  showPerson = true,
}: {
  entries: ActivityEntry[]
  showPerson?: boolean
}) {
  const grid = useGrid({
    data: entries,
    columns: showPerson ? columns : personColumns,
    getRowId: ({ id }) => id,
    filters: showPerson ? filters : personFilters,
    phoneColumns: ["time", "action", "target"],
    sorting: [{ id: "time", desc: true }],
  })
  return <GridCard {...grid.cardProps} noun="changes" />
}
