import { format, isSameDay } from "date-fns"

export const formatTime = (date: Date) => format(date, "MMM d, h:mm a")

export const formatDayRange = (start: Date, end: Date) =>
  isSameDay(start, end)
    ? format(start, "MMM d")
    : `${format(start, "MMM d")} – ${format(end, "MMM d")}`

// "just now", "5 min ago", "3 hr ago", then the date.
export function timeAgo(date: Date) {
  const minutes = Math.round((Date.now() - date.getTime()) / 60000)
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} hr ago`
  return formatTime(date)
}

// How long ago, without the date fallback: "5 min", "12 hr", "3 days".
export function age(date: Date) {
  const minutes = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours} hr`
  return `${Math.round(hours / 24)} days`
}
