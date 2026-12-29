import { useId, useMemo, useState, type FormEvent } from "react"
import { addDays, format, parseISO } from "date-fns"
import { PlusIcon } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { navPage } from "@/lib/navigation"
import { TeamCalendar } from "@/components/team-calendar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PersonSelect } from "@/components/person-select"
import { currentUser, personName, teamMembers } from "@/mocks/people"
import { ptoEntries, type PtoEntry } from "@/mocks/team"

const colors = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--maintenance)",
]

// The form inside the dialog. It remounts each time the dialog opens, so it
// starts from the day that was clicked, or empty from the Add PTO button.
function PtoForm({
  day,
  onAdd,
}: {
  day: string
  onAdd: (entry: Omit<PtoEntry, "id">) => void
}) {
  const [start, setStart] = useState(day)
  const [personId, setPersonId] = useState(currentUser.id)
  const id = useId()

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onAdd({
      personId,
      start: parseISO(start),
      end: parseISO(String(form.get("end"))),
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-person`}>Who</Label>
        <PersonSelect
          id={`${id}-person`}
          value={personId}
          onValueChange={setPersonId}
          choices={teamMembers}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-start`}>First day</Label>
          <Input
            id={`${id}-start`}
            type="date"
            required
            value={start}
            onChange={(event) => setStart(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-end`}>Last day</Label>
          <Input
            id={`${id}-end`}
            name="end"
            type="date"
            required
            min={start}
            defaultValue={day}
          />
        </div>
      </div>
      <DialogFooter>
        <Button type="submit">Add</Button>
      </DialogFooter>
    </form>
  )
}

const calendarPage = navPage("Team", "PTO calendar")

export default function PtoPage() {
  // Mockup only: additions are lost when you leave the page.
  const [entries, setEntries] = useState(ptoEntries)

  const events = useMemo(() => {
    const people = [...new Set(entries.map(({ personId }) => personId))]
    return entries.map(({ id, personId, start, end }) => ({
      id,
      title: personName(personId),
      start,
      // The calendar treats the end as exclusive.
      end: addDays(end, 1),
      allDay: true,
      color: colors[people.indexOf(personId) % colors.length],
    }))
  }, [entries])

  const [open, setOpen] = useState(false)
  // The day the form starts on, as yyyy-MM-dd; empty from the Add PTO button.
  const [day, setDay] = useState("")
  // A new key each time it opens, so the form starts over.
  const [formKey, setFormKey] = useState(0)
  const add = (next: string) => {
    setDay(next)
    setFormKey((key) => key + 1)
    setOpen(true)
  }

  return (
    <>
      <PageHeader title="PTO calendar">
        <Button onClick={() => add("")}>
          <PlusIcon />
          Add PTO
        </Button>
      </PageHeader>
      <TeamCalendar
        icon={calendarPage.icon}
        events={events}
        onAdd={({ date }) => add(format(date, "yyyy-MM-dd"))}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add PTO</DialogTitle>
          </DialogHeader>
          <PtoForm
            key={formKey}
            day={day}
            onAdd={(entry) => {
              setEntries((current) => [
                ...current,
                { ...entry, id: `p${current.length}` },
              ])
              setOpen(false)
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
