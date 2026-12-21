// Sample data for the Team mockups. Everyone and everything here is made up.
// Dates are relative to today so the pages always look current.
//
// People are kept by their Entra object ID, as the real tables will. The
// rows below are written with names for readability and turned into IDs.
import { useSyncExternalStore } from "react"
import {
  addDays,
  addHours,
  addWeeks,
  format,
  isSameDay,
  startOfDay,
  startOfWeek,
  subHours,
} from "date-fns"

import type { Tone } from "@/lib/tones"
import { idOf, teamMembers } from "@/mocks/people"

const now = new Date()
const today = startOfDay(now)
const thisWeek = startOfWeek(today, { weekStartsOn: 1 })

// What an announcement is about, which sets its color. Picked when posting.
export const announcementCategories = [
  { value: "freeze", label: "Freeze or outage", tone: "rose" },
  { value: "project", label: "Project update", tone: "indigo" },
  { value: "runbook", label: "Runbook", tone: "teal" },
  { value: "general", label: "General", tone: "sky" },
] as const satisfies { value: string; label: string; tone: Tone }[]

export type AnnouncementCategory =
  (typeof announcementCategories)[number]["value"]

export const categoryOf = (value: AnnouncementCategory) =>
  announcementCategories.find((category) => category.value === value)!

export type Announcement = {
  id: string
  title: string
  body: string
  authorId: string
  date: Date
  category: AnnouncementCategory
  pinned: boolean
  // After this day it moves to Expired and off the dashboard.
  expires?: Date
  // Asks the team to confirm they've read it.
  needsAck: boolean
  // Who has confirmed, the author included.
  readBy: string[]
}

const posted: Announcement[] = [
  {
    title: "Change freeze starts next Friday",
    body: "Only emergency changes are allowed during the freeze. Finish any planned patching before then, and send exceptions to the team lead.",
    author: "Jordan Lee",
    date: subHours(now, 5),
    category: "freeze" as const,
    pinned: true,
    expires: addDays(thisWeek, 18),
    needsAck: true,
    readBy: ["Jordan Lee", "Alex Morgan", "Priya Shah", "Sam Rivera"],
  },
  {
    title: "SQL Server 2016 upgrades: 12 instances left",
    body: "The remaining instances are scheduled over the next two months. Check the change calendar for your servers.",
    author: "Sam Rivera",
    date: addDays(now, -2),
    category: "project" as const,
    pinned: false,
    needsAck: false,
    readBy: ["Sam Rivera"],
  },
  {
    title: "New runbook for availability group failovers",
    body: "The runbook now covers planned and forced failovers, with checks to run before and after each one.",
    author: "Priya Shah",
    date: addDays(now, -6),
    category: "runbook" as const,
    pinned: false,
    needsAck: true,
    readBy: ["Priya Shah", "Alex Morgan", "Chris Nolan"],
  },
  {
    title: "Holiday on-call rota is out",
    body: "Swap requests for the holiday weeks were due last Friday. Anything later goes through the team lead.",
    author: "Jordan Lee",
    date: addDays(now, -12),
    category: "general" as const,
    pinned: false,
    expires: addDays(today, -2),
    needsAck: false,
    readBy: ["Jordan Lee"],
  },
].map(({ author, readBy, ...announcement }, index) => ({
  ...announcement,
  id: `a${index}`,
  authorId: idOf(author),
  readBy: readBy.map(idOf),
}))

// Posts and read confirmations last until the page reloads.
let announcementList = posted
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const setAnnouncements = (next: Announcement[]) => {
  announcementList = next
  listeners.forEach((listener) => listener())
}

// Every announcement, newest first, with the session's posts and reads.
export const useAnnouncements = () =>
  useSyncExternalStore(subscribe, () => announcementList)

// The sample announcements as first loaded, for other sample data.
export const announcements = posted

export const isExpired = ({ expires }: Announcement) =>
  !!expires && expires < startOfDay(new Date())

export function postAnnouncement(
  announcement: Omit<Announcement, "id" | "date" | "readBy">
) {
  setAnnouncements([
    {
      ...announcement,
      id: `a${announcementList.length}-${Date.now()}`,
      date: new Date(),
      readBy: [announcement.authorId],
    },
    ...announcementList,
  ])
}

export function acknowledge(id: string, personId: string) {
  setAnnouncements(
    announcementList.map((announcement) =>
      announcement.id === id && !announcement.readBy.includes(personId)
        ? { ...announcement, readBy: [...announcement.readBy, personId] }
        : announcement
    )
  )
}

const update = (id: string, change: Partial<Announcement>) =>
  setAnnouncements(
    announcementList.map((announcement) =>
      announcement.id === id ? { ...announcement, ...change } : announcement
    )
  )

export const setPinned = (id: string, pinned: boolean) => update(id, { pinned })

// Ends it today, by expiring it yesterday.
export const expireNow = (id: string) =>
  update(id, { expires: addDays(startOfDay(new Date()), -1) })

// Deletes it, and returns a function that puts it back where it was.
export function deleteAnnouncement(id: string) {
  const index = announcementList.findIndex((item) => item.id === id)
  const removed = announcementList[index]
  setAnnouncements(announcementList.filter((item) => item.id !== id))
  return () => {
    const next = [...announcementList]
    next.splice(index, 0, removed)
    setAnnouncements(next)
  }
}

// The team members who haven't confirmed yet.
export const unread = ({ readBy }: Announcement) =>
  teamMembers.filter(({ id }) => !readBy.includes(id))

const rota = [
  "Alex Morgan",
  "Priya Shah",
  "Sam Rivera",
  "Chris Nolan",
  "Taylor Kim",
]

export const onCallWeeks = Array.from({ length: 6 }, (_, week) => ({
  start: addWeeks(thisWeek, week),
  end: addDays(addWeeks(thisWeek, week), 6),
  primaryId: idOf(rota[week % rota.length]),
  secondaryId: idOf(rota[(week + 1) % rota.length]),
}))

export type PtoEntry = { id: string; personId: string; start: Date; end: Date }

// `end` is the last day off.
export const ptoEntries: PtoEntry[] = [
  { person: "Taylor Kim", start: today, end: addDays(today, 2) },
  {
    person: "Chris Nolan",
    start: addDays(thisWeek, 7),
    end: addDays(thisWeek, 11),
  },
  {
    person: "Jordan Lee",
    start: addDays(thisWeek, 10),
    end: addDays(thisWeek, 15),
  },
  {
    person: "Alex Morgan",
    start: addDays(thisWeek, 21),
    end: addDays(thisWeek, 25),
  },
].map(({ person, ...entry }, index) => ({
  ...entry,
  id: `p${index}`,
  personId: idOf(person),
}))

// After-hours and weekend changes the team has signed up for. Changes are
// tracked in ServiceNow (SNOW); this keeps the CHG number and a link to it.
export type Change = {
  id: string
  // The ServiceNow change number, such as CHG0041872.
  number: string
  // The change in ServiceNow, when there's a link.
  link?: string
  title: string
  target: string
  ownerId: string
  start: Date
  end: Date
  // Anything the team should know, such as a rollback plan.
  notes?: string
}

// A placeholder until we know the real ServiceNow instance.
const snowLink = (number: string) =>
  `https://example.service-now.com/change_request.do?sysparm_query=number=${number}`

export const changes: Change[] = [
  { day: 1, hour: 22, hours: 2, number: "CHG0041872", title: "Cumulative update", target: "SQLPRD-014", owner: "Alex Morgan", notes: "Rollback: uninstall the CU and restart." },
  { day: 4, hour: 20, hours: 4, number: "CHG0041903", title: "Storage expansion", target: "SQLPRD-AG02", owner: "Sam Rivera" },
  { day: 9, hour: 22, hours: 3, number: "CHG0042015", title: "AG failover test", target: "SQLPRD-AG01", owner: "Priya Shah", notes: "Fail back to the primary site by 1 AM." },
  { day: 11, hour: 19, hours: 4, number: "CHG0042020", title: "Windows patching", target: "SQLUAT-003 to 009", owner: "Chris Nolan" },
  { day: 13, hour: 8, hours: 6, number: "CHG0042077", title: "Data center cutover rehearsal", target: "DC2 SQL estate", owner: "Jordan Lee", notes: "App teams on the bridge from 8 AM." },
  { day: 18, hour: 18, hours: 5, number: "CHG0042131", title: "Upgrade to SQL Server 2022", target: "SQLPRD-031", owner: "Sam Rivera" },
  { day: 0, hour: 21, hours: 2, number: "CHG0041850", title: "Log drive expansion", target: "SQLUAT-014", owner: "Chris Nolan", notes: "Grow L: from 50 to 100 GB online." },
].map(({ day, hour, hours, owner, ...change }, index) => {
  const start = addHours(addDays(today, day), hour)
  return {
    ...change,
    id: `c${index}`,
    ownerId: idOf(owner),
    link: snowLink(change.number),
    start,
    end: addHours(start, hours),
  }
})

export type PersonStatus = {
  label: string
  variant: "destructive-light" | "warning-light" | "maintenance-light"
}

// What's going on with someone right now, for a lozenge by their name: on
// call this week, out today, or a change of theirs today.
export function personStatus(personId: string): PersonStatus[] {
  const statuses: PersonStatus[] = []
  const now = new Date()
  const week = onCallWeeks.find(({ start, end }) => start <= now && now < addDays(end, 1))
  if (week?.primaryId === personId) statuses.push({ label: "On call", variant: "destructive-light" })
  if (week?.secondaryId === personId) statuses.push({ label: "On call, secondary", variant: "destructive-light" })
  const out = ptoEntries.find(
    (entry) => entry.personId === personId && entry.start <= now && now < addDays(entry.end, 1)
  )
  if (out) {
    statuses.push({
      // The day they're back.
      label: isSameDay(out.end, now) ? "Out today" : `Out, back ${format(addDays(out.end, 1), "MMM d")}`,
      variant: "warning-light",
    })
  }
  const change = changes.find(
    (item) => item.ownerId === personId && isSameDay(item.start, now) && item.end > now
  )
  if (change) {
    statuses.push({
      label: change.start.getHours() >= 17 ? "Change tonight" : "Change today",
      variant: "maintenance-light",
    })
  }
  return statuses
}
