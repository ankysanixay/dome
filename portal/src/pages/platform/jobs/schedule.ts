// A job's schedule, as the picker edits it, and its label, such as
// "Daily 2:30 AM", which is what's saved and shown. Control-M runs the job
// on it.
import { format, isValid, parse, startOfDay } from "date-fns"

export const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const weekdayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]
export const minuteSteps = [5, 10, 15, 30]

export type Time = { hour: number; minute: number }

export type Schedule = {
  repeat: Repeat
  every: number
  // Weekly: day numbers, Sunday first.
  days: number[]
  // Once: the day it runs.
  date: Date
  time: Time
}

export const repeats = [
  { value: "minutes", label: "Every few minutes" },
  { value: "hourly", label: "Hourly" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "once", label: "Once" },
] as const
export type Repeat = (typeof repeats)[number]["value"]

export const timeLabel = ({ hour, minute }: Time) =>
  `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`

const dateFormat = "MMM d, yyyy"

// What's saved. Empty while it's missing something, such as a weekly job
// with no days picked.
export function scheduleLabel(schedule: Schedule): string {
  const time = timeLabel(schedule.time)
  switch (schedule.repeat) {
    case "minutes":
      return `Every ${schedule.every} min`
    case "hourly":
      return "Hourly"
    case "daily":
      return `Daily ${time}`
    case "weekly":
      return schedule.days.length
        ? `${[...schedule.days]
            .sort()
            .map((day) => weekdays[day])
            .join(", ")} ${time}`
        : ""
    case "once":
      return `Once ${format(schedule.date, dateFormat)} ${time}`
  }
}

// The schedule in words, under the picker.
export function describeSchedule(schedule: Schedule): string {
  const time = timeLabel(schedule.time)
  switch (schedule.repeat) {
    case "minutes":
      return `Runs every ${schedule.every} minutes, all day.`
    case "hourly":
      return "Runs at the start of every hour."
    case "daily":
      return `Runs every day at ${time}.`
    case "weekly": {
      if (!schedule.days.length) return "Pick at least one day."
      if (schedule.days.length === 7) return `Runs every day at ${time}.`
      const names = [...schedule.days].sort().map((day) => weekdayNames[day])
      const list =
        names.length > 1
          ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
          : names[0]
      return `Runs every ${list} at ${time}.`
    }
    case "once":
      return `Runs once, on ${format(schedule.date, "EEEE, MMMM d, yyyy")} at ${time}.`
  }
}

const tomorrow = () => new Date(startOfDay(new Date()).getTime() + 864e5)

function readTime(text: string): Time | undefined {
  const match = text.match(/^(\d{1,2}):(\d{2}) (AM|PM)$/)
  if (!match) return undefined
  const [, hour, minute, half] = match
  return {
    hour: (Number(hour) % 12) + (half === "PM" ? 12 : 0),
    minute: Number(minute),
  }
}

// Reads a label back, for editing. Anything it can't read starts as daily
// at midnight.
export function parseScheduleLabel(label: string): Schedule {
  const schedule: Schedule = {
    repeat: "daily",
    every: 15,
    days: [1],
    date: tomorrow(),
    time: { hour: 0, minute: 0 },
  }
  const text = label.trim()
  const minutes = text.match(/^Every (\d+) min$/)
  if (minutes)
    return { ...schedule, repeat: "minutes", every: Number(minutes[1]) }
  if (text === "Hourly") return { ...schedule, repeat: "hourly" }

  const time = readTime(text.split(" ").slice(-2).join(" "))
  if (!time) return schedule
  const rest = text.split(" ").slice(0, -2).join(" ")
  if (rest === "Daily") return { ...schedule, time }
  if (rest.startsWith("Once ")) {
    const date = parse(rest.slice(5), dateFormat, new Date())
    return isValid(date)
      ? { ...schedule, repeat: "once", date, time }
      : schedule
  }
  const days = rest.split(", ").map((day) => weekdays.indexOf(day))
  return days.every((day) => day >= 0)
    ? { ...schedule, repeat: "weekly", days, time }
    : schedule
}
