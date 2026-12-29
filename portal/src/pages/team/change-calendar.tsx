import { useId, useMemo, useState, type FormEvent } from "react"
import { addHours, format, parseISO, setHours } from "date-fns"
import { PlusIcon } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { SimpleTable } from "@/components/simple-table"
import { SummaryCard } from "@/components/summary-card"
import { TeamCalendar, type CalendarSlot } from "@/components/team-calendar"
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
import { Textarea } from "@/components/ui/textarea"
import { PersonPopover } from "@/components/person-popover"
import { PersonSelect } from "@/components/person-select"
import { ChangeLink } from "@/pages/team/change-link"
import { formatTime } from "@/lib/dates"
import { navPage } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { currentUser, teamMembers } from "@/mocks/people"
import { changes, type Change } from "@/mocks/team"

const page = navPage("Team", "Change calendar")

// What a datetime-local input takes.
const toInput = (date: Date) => format(date, "yyyy-MM-dd'T'HH:mm")

// A clicked time slot starts there; a clicked day starts the evening, since this
// calendar is for after-hours changes. The Add change button leaves both empty.
function draftTimes(slot?: CalendarSlot) {
  if (!slot) return { start: "", end: "" }
  const start = slot.allDay ? setHours(slot.date, 18) : slot.date
  return {
    start: toInput(start),
    end: toInput(addHours(start, slot.allDay ? 4 : 2)),
  }
}

const fields = [
  { name: "title", label: "Summary", placeholder: "Cumulative update" },
  { name: "target", label: "Target", placeholder: "SQLPRD-014" },
] as const

// The form inside the dialog. It remounts each time the dialog opens, so it
// starts from the slot that was clicked.
function ChangeForm({
  slot,
  onAdd,
}: {
  slot?: CalendarSlot
  onAdd: (change: Omit<Change, "id">) => void
}) {
  const [times, setTimes] = useState(() => draftTimes(slot))
  const [ownerId, setOwnerId] = useState(currentUser.id)
  const id = useId()

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name)).trim()
    onAdd({
      number: text("number").toUpperCase(),
      link: text("link") || undefined,
      title: text("title"),
      target: text("target"),
      ownerId,
      start: parseISO(times.start),
      end: parseISO(times.end),
      notes: text("notes") || undefined,
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-number`}>CHG#</Label>
          <Input
            id={`${id}-number`}
            name="number"
            placeholder="CHG0042200"
            required
            // SNOW change numbers: CHG and digits. Uppercased on save.
            pattern="\s*[Cc][Hh][Gg]\d+\s*"
            title="A ServiceNow change number, such as CHG0042200"
            autoFocus
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-link`}>
            SNOW link{" "}
            <span className="font-normal text-muted-foreground">
              (optional)
            </span>
          </Label>
          <Input
            id={`${id}-link`}
            name="link"
            type="url"
            placeholder="https://…service-now.com/…"
          />
        </div>
        {fields.map(({ name, label, placeholder }) => (
          <div
            key={name}
            // Summary gets the whole row, so the times share the last one.
            className={cn(
              "flex flex-col gap-2",
              name === "title" && "sm:col-span-2"
            )}
          >
            <Label htmlFor={`${id}-${name}`}>{label}</Label>
            <Input
              id={`${id}-${name}`}
              name={name}
              placeholder={placeholder}
              required
              pattern=".*\S.*"
            />
          </div>
        ))}
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-owner`}>Owner</Label>
          <PersonSelect
            id={`${id}-owner`}
            value={ownerId}
            onValueChange={setOwnerId}
            choices={teamMembers}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-start`}>Starts</Label>
          <Input
            id={`${id}-start`}
            type="datetime-local"
            required
            value={times.start}
            onChange={(event) =>
              setTimes((current) => ({ ...current, start: event.target.value }))
            }
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-end`}>Ends</Label>
          <Input
            id={`${id}-end`}
            type="datetime-local"
            required
            min={times.start}
            value={times.end}
            onChange={(event) =>
              setTimes((current) => ({ ...current, end: event.target.value }))
            }
          />
        </div>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor={`${id}-notes`}>
            Notes{" "}
            <span className="font-normal text-muted-foreground">
              (optional)
            </span>
          </Label>
          <Textarea
            id={`${id}-notes`}
            name="notes"
            rows={2}
            maxLength={280}
            placeholder="Rollback plan, who to call, anything to watch"
          />
        </div>
      </div>
      <DialogFooter>
        <Button type="submit">Add</Button>
      </DialogFooter>
    </form>
  )
}

const calendarPage = navPage("Team", "Change calendar")

export default function ChangeCalendarPage() {
  // Mockup only: additions are lost when you leave the page.
  const [items, setItems] = useState(changes)
  const [open, setOpen] = useState(false)
  const [slot, setSlot] = useState<CalendarSlot>()
  // A new key each time it opens, so the form starts over.
  const [formKey, setFormKey] = useState(0)
  const add = (next?: CalendarSlot) => {
    setSlot(next)
    setFormKey((key) => key + 1)
    setOpen(true)
  }

  // After-hours and weekend changes from ServiceNow.
  const events = useMemo(
    () =>
      items.map((item) => ({
        id: item.id,
        title: `${item.number}: ${item.title}`,
        start: item.start,
        end: item.end,
        color: "var(--maintenance)",
        data: item,
      })),
    [items]
  )
  const rows = useMemo(
    () => [...items].sort((a, b) => a.start.getTime() - b.start.getTime()),
    [items]
  )

  return (
    <>
      <PageHeader title="Change calendar">
        <Button onClick={() => add()}>
          <PlusIcon />
          Add change
        </Button>
      </PageHeader>
      <TeamCalendar
        icon={calendarPage.icon}
        events={events}
        scrollToHour={16}
        onAdd={add}
        renderDetails={(event) => {
          const item = event.data as Change
          return (
            <div className="flex flex-col gap-3 text-sm">
              <PersonPopover id={item.ownerId} />
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt className="text-muted-foreground">CHG#</dt>
                <dd>
                  <ChangeLink number={item.number} link={item.link} />
                </dd>
                <dt className="text-muted-foreground">Target</dt>
                <dd>{item.target}</dd>
                {item.notes && (
                  <>
                    <dt className="text-muted-foreground">Notes</dt>
                    <dd className="whitespace-pre-line">{item.notes}</dd>
                  </>
                )}
              </dl>
            </div>
          )
        }}
      />
      <SummaryCard title="Upcoming" icon={page.icon}>
        <SimpleTable
          rows={rows}
          rowKey={({ id }) => id}
          columns={[
            {
              header: "CHG#",
              cell: ({ number, link }) => (
                <ChangeLink number={number} link={link} />
              ),
            },
            {
              header: "Summary",
              cell: ({ title, notes }) => (
                <>
                  <div>{title}</div>
                  {notes && (
                    <div className="text-xs text-muted-foreground">{notes}</div>
                  )}
                </>
              ),
            },
            { header: "Target", cell: ({ target }) => target },
            { header: "Starts", cell: ({ start }) => formatTime(start) },
            { header: "Ends", cell: ({ end }) => formatTime(end) },
            {
              header: "Owner",
              cell: ({ ownerId }) => <PersonPopover id={ownerId} />,
            },
          ]}
        />
      </SummaryCard>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add change</DialogTitle>
          </DialogHeader>
          <ChangeForm
            key={formKey}
            slot={slot}
            onAdd={(next) => {
              setItems((current) => [
                ...current,
                { ...next, id: `c${current.length}` },
              ])
              setOpen(false)
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
