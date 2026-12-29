import { useState, type ReactNode } from "react"
import { addDays, format } from "date-fns"

import {
  EventCalendar,
  type EventCalendarRenderEventProps,
} from "@/components/reui/event-calendar/event-calendar"
import { EventCalendarContent } from "@/components/reui/event-calendar/event-calendar-content"
import {
  EventCalendarNav,
  EventCalendarNavNext,
  EventCalendarNavPrev,
  EventCalendarNavToday,
  EventCalendarTitle,
  EventCalendarViewSwitcher,
} from "@/components/reui/event-calendar/event-calendar-nav"
import type {
  CalendarEvent,
  CalendarView,
} from "@/components/reui/event-calendar/event-calendar-types"
import { IconChip } from "@/components/icon-chip"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { TooltipProvider } from "@/components/ui/tooltip"
import { formatDayRange, formatTime } from "@/lib/dates"
import { cn } from "@/lib/utils"
import type { LucideIcon } from "lucide-react"

const views: CalendarView[] = ["day", "week", "month"]
const interactions = { drag: false, resize: false, selectSlot: false }

// Month view leaves out the start time, which would cut titles short. On phones a timed
// event is only one narrow day wide, so it shows as a dot. Clicking has the rest.
function renderEvent({
  occurrence: { event },
  view,
}: EventCalendarRenderEventProps) {
  // Week columns are narrow but tall, so wrap; on phones only the block fits.
  if (view === "week" && !event.allDay) {
    return (
      <span className="font-medium wrap-break-word whitespace-normal max-md:hidden">
        {event.title}
      </span>
    )
  }
  // Otherwise there's room for the built-in title and time.
  if (view !== "month") return undefined

  return (
    <>
      <span
        aria-hidden
        className={cn(
          "size-1.5 shrink-0 rounded-full bg-(--ec-event-color)",
          !event.allDay && "max-md:mx-auto max-md:size-2.5"
        )}
      />
      <span
        className={cn(
          "truncate font-medium",
          // Keeps its height so the dot is still easy to tap.
          !event.allDay && "max-md:invisible max-md:w-0"
        )}
      >
        {event.title}
      </span>
    </>
  )
}

function renderDayHeader({ day, view }: { day: Date; view: CalendarView }) {
  if (view !== "week") return undefined
  return (
    <>
      <span className="max-md:hidden">{format(day, "EEE d")}</span>
      <span className="flex flex-col items-center md:hidden">
        <span className="text-muted-foreground">{format(day, "EEEEE")}</span>
        {format(day, "d")}
      </span>
    </>
  )
}

// Where a click on the calendar landed: a whole day, or a time slot in day and week view.
export type CalendarSlot = { date: Date; end?: Date; allDay: boolean }

// Day cells and time slots that open the add dialog get the pointer cursor.
const addableCells =
  "[&_[data-slot=event-calendar-all-day-cell]]:cursor-pointer [&_[data-slot=event-calendar-day-column]]:cursor-pointer [&_[data-slot=event-calendar-month-cell]]:cursor-pointer"

function formatWhen({ allDay, start, end }: CalendarEvent) {
  return allDay
    ? formatDayRange(start, addDays(end, -1))
    : `${formatTime(start)} – ${formatTime(end)}`
}

export function TeamCalendar({
  icon,
  events,
  scrollToHour = 7,
  weekStartsOn = 0,
  onAdd,
  renderDetails,
}: {
  // The page's icon and color, for the chip by the month, like a card title.
  icon: LucideIcon
  events: CalendarEvent[]
  // More about an event, under its time in the dialog that clicking it opens.
  renderDetails?: (event: CalendarEvent) => ReactNode
  // Clicking a day or time slot calls this, to open an add dialog.
  onAdd?: (slot: CalendarSlot) => void
  // Where the day and week views start; earlier hours are a scroll away.
  scrollToHour?: number
  // 0 is Sunday, 1 is Monday.
  weekStartsOn?: 0 | 1
}) {
  const [open, setOpen] = useState(false)
  // Kept after closing so the dialog doesn't go blank while it fades out.
  const [selected, setSelected] = useState<CalendarEvent>()

  return (
    <Card className="py-0">
      <CardContent className="p-0">
        <EventCalendar
          events={events}
          views={views}
          defaultView="month"
          scrollToHour={scrollToHour}
          weekStartsOn={weekStartsOn}
          interactions={interactions}
          renderEvent={renderEvent}
          renderDayHeader={renderDayHeader}
          onEventClick={({ event }) => {
            setSelected(event)
            setOpen(true)
          }}
          onSlotClick={
            onAdd && (({ date, end, allDay }) => onAdd({ date, end, allDay }))
          }
          showDayAddButton={Boolean(onAdd)}
          eventTooltip
          offDays
          className={cn(
            "h-[720px] w-full max-md:[--ec-gutter-width:3.75rem]",
            onAdd && addableCells
          )}
        >
          {/* Laid out like a card header: the chip and the period on the
              left, the controls on the right. */}
          <EventCalendarNav className="gap-3 p-4">
            <TooltipProvider delay={600}>
              <IconChip icon={icon} />
              <EventCalendarTitle className="text-base leading-8" />
              <div className="grow" />
              <div className="flex items-center gap-1">
                <EventCalendarNavToday />
                <EventCalendarViewSwitcher />
                <EventCalendarNavPrev />
                <EventCalendarNavNext />
              </div>
            </TooltipProvider>
          </EventCalendarNav>
          <EventCalendarContent />
        </EventCalendar>
      </CardContent>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="pr-8">{selected?.title}</DialogTitle>
            <DialogDescription>
              {selected && formatWhen(selected)}
            </DialogDescription>
          </DialogHeader>
          {selected && renderDetails?.(selected)}
        </DialogContent>
      </Dialog>
    </Card>
  )
}
