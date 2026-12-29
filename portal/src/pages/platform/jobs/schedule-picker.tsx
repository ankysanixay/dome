import { format, startOfDay } from "date-fns"
import { CalendarIcon, ClockIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import {
  describeSchedule,
  minuteSteps,
  parseScheduleLabel,
  repeats,
  scheduleLabel,
  timeLabel,
  weekdays,
  type Repeat,
  type Schedule,
  type Time,
} from "@/pages/platform/jobs/schedule"

// Clock order: 12, then 1 to 11.
const hours = Array.from({ length: 12 }, (_, index) => index || 12)
const minutes = Array.from({ length: 12 }, (_, index) => index * 5)

function TimeColumn<T>({
  label,
  options,
  selected,
  text,
  onPick,
}: {
  label: string
  options: T[]
  selected: T
  text: (option: T) => string
  onPick: (option: T) => void
}) {
  return (
    <div
      role="listbox"
      aria-label={label}
      className="flex max-h-56 flex-col gap-0.5 overflow-y-auto p-1"
    >
      {options.map((option) => (
        <Button
          key={text(option)}
          role="option"
          aria-selected={option === selected}
          // Shows the picked one when the list opens.
          ref={
            option === selected
              ? (button: HTMLButtonElement | null) =>
                  button?.scrollIntoView({ block: "nearest" })
              : undefined
          }
          variant={option === selected ? "default" : "ghost"}
          size="sm"
          className="w-11 shrink-0 justify-center"
          onClick={() => onPick(option)}
        >
          {text(option)}
        </Button>
      ))}
    </div>
  )
}

// Hours, minutes in steps of 5, and AM or PM.
function TimePicker({
  id,
  value,
  onChange,
}: {
  id: string
  value: Time
  onChange: (time: Time) => void
}) {
  const pm = value.hour >= 12
  const hour12 = value.hour % 12 || 12
  const set = (hour: number, minute: number, isPm: boolean) =>
    onChange({ hour: (hour % 12) + (isPm ? 12 : 0), minute })
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            id={id}
            variant="outline"
            className="w-full justify-start font-normal"
          />
        }
      >
        <ClockIcon className="text-muted-foreground" />
        {timeLabel(value)}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0!">
        <div className="flex divide-x">
          <TimeColumn
            label="Hour"
            options={hours}
            selected={hour12}
            text={String}
            onPick={(hour) => set(hour, value.minute, pm)}
          />
          <TimeColumn
            label="Minute"
            options={minutes}
            selected={value.minute}
            text={(minute) => String(minute).padStart(2, "0")}
            onPick={(minute) => set(hour12, minute, pm)}
          />
          <TimeColumn
            label="AM or PM"
            options={["AM", "PM"]}
            selected={pm ? "PM" : "AM"}
            text={String}
            onPick={(half) => set(hour12, value.minute, half === "PM")}
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}

function DatePicker({
  id,
  value,
  onChange,
}: {
  id: string
  value: Date
  onChange: (date: Date) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            variant="outline"
            className="w-full justify-start font-normal"
          />
        }
      >
        <CalendarIcon className="text-muted-foreground" />
        {format(value, "EEE, MMM d, yyyy")}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0!">
        <Calendar
          mode="single"
          selected={value}
          defaultMonth={value}
          disabled={{ before: startOfDay(new Date()) }}
          onSelect={(date) => {
            if (!date) return
            onChange(date)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

// Picks when a job runs: how often, on which days or date, and at what
// time. Gives back a label such as "Mon, Thu 2:30 AM", or nothing while
// it's missing something.
export function SchedulePicker({
  id,
  value,
  onChange,
}: {
  id: string
  value: string
  onChange: (label: string) => void
}) {
  // Kept here too, since a label can't hold a weekly job with no days yet.
  const [schedule, setSchedule] = useState(() => parseScheduleLabel(value))
  const [lastLabel, setLastLabel] = useState(value)
  // A new job brings its own default schedule.
  if (value !== lastLabel) {
    setLastLabel(value)
    setSchedule(parseScheduleLabel(value))
  }

  function update(change: Partial<Schedule>) {
    const next = { ...schedule, ...change }
    const label = scheduleLabel(next)
    setSchedule(next)
    setLastLabel(label)
    onChange(label)
  }

  const { repeat } = schedule
  const hasTime = repeat === "daily" || repeat === "weekly" || repeat === "once"

  return (
    <div className="flex flex-col gap-2">
      {/* How often, which days or date, and when: one row where it fits. */}
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex w-32 flex-col gap-2">
          <Label htmlFor={`${id}-repeat`}>Schedule</Label>
          <Select
            items={repeats.map(({ value, label }) => ({ value, label }))}
            value={repeat}
            onValueChange={(value) => update({ repeat: value as Repeat })}
          >
            <SelectTrigger id={`${id}-repeat`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {repeats.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {repeat === "minutes" && (
          <div className="flex w-40 flex-col gap-2">
            <Label htmlFor={`${id}-every`}>Every</Label>
            <Select
              items={minuteSteps.map((step) => ({
                value: String(step),
                label: `${step} minutes`,
              }))}
              value={String(schedule.every)}
              onValueChange={(value) => update({ every: Number(value) })}
            >
              <SelectTrigger id={`${id}-every`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {minuteSteps.map((step) => (
                  <SelectItem key={step} value={String(step)}>
                    {step} minutes
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {repeat === "weekly" && (
          <fieldset className="flex min-w-0 flex-col">
            <legend className="mb-2 text-sm leading-none font-medium">
              On
            </legend>
            <div className="flex gap-1">
              {weekdays.map((day, index) => {
                const on = schedule.days.includes(index)
                return (
                  <Button
                    key={day}
                    type="button"
                    size="sm"
                    variant={on ? "default" : "outline"}
                    aria-pressed={on}
                    className="w-9 px-0"
                    onClick={() =>
                      update({
                        days: on
                          ? schedule.days.filter((other) => other !== index)
                          : [...schedule.days, index],
                      })
                    }
                  >
                    {day}
                  </Button>
                )
              })}
            </div>
          </fieldset>
        )}

        {repeat === "once" && (
          <div className="flex w-52 flex-col gap-2">
            <Label htmlFor={`${id}-date`}>Date</Label>
            <DatePicker
              id={`${id}-date`}
              value={schedule.date}
              onChange={(date) => update({ date })}
            />
          </div>
        )}

        {hasTime && (
          <div className="flex w-32 flex-col gap-2">
            <Label htmlFor={`${id}-time`}>Time</Label>
            <TimePicker
              id={`${id}-time`}
              value={schedule.time}
              onChange={(time) => update({ time })}
            />
          </div>
        )}
      </div>
      <p
        id={`${id}-help`}
        className={cn(
          "text-xs",
          scheduleLabel(schedule) ? "text-muted-foreground" : "text-destructive"
        )}
      >
        {describeSchedule(schedule)} Control-M runs it on this schedule.
      </p>
    </div>
  )
}
