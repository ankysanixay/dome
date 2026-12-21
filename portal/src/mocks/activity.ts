import { startOfHour, subHours } from "date-fns"

import { formatDayRange } from "@/lib/dates"
import type { Platform } from "@/mocks/platforms"
import { announcements, changes, ptoEntries } from "@/mocks/team"
import { inventory } from "@/mocks/inventory"
import { idOf, personName } from "@/mocks/people"
import { jobLibrary } from "@/mocks/job-library"

// One change someone made.
export type ActivityEntry = {
  id: string
  time: Date
  // Who did it, by Entra object ID; DOME for what it does on its own.
  personId: string
  action: string
  // What was changed, such as a server or a script.
  target: string
  detail: string
}

type Row = [
  hoursAgo: number,
  person: string,
  action: string,
  target: string,
  detail: string,
]

const now = startOfHour(new Date())

const toEntries = (prefix: string, rows: Row[]): ActivityEntry[] =>
  rows.map(([hoursAgo, person, action, target, detail], index) => ({
    id: `${prefix}-${index}`,
    time: subHours(now, hoursAgo),
    personId: person === "DOME" ? "DOME" : idOf(person),
    action,
    target,
    detail,
  }))

const cache = new Map<Platform, ActivityEntry[]>()

// Changes to a platform's servers, jobs and scripts over the last two weeks.
export function platformActivity(platform: Platform): ActivityEntry[] {
  const cached = cache.get(platform)
  if (cached) return cached

  const servers = inventory[platform].map(({ name }) => name)
  const server = (index: number) => servers[index % servers.length]
  const scripts = jobLibrary[platform].map(({ name }) => name)
  const script = (index: number) => scripts[index % scripts.length]
  const noun = platform === "Snowflake" ? "account" : "server"

  const rows: Row[] = [
    [1, "Priya Shah", "Updated the owner", server(7), "HR Systems → Analytics"],
    [
      2,
      "DOME",
      "Ran discovery",
      `All ${platform}`,
      `${servers.length} found, none new`,
    ],
    [
      4,
      "Alex Morgan",
      `Added a job`,
      server(3),
      "Full backup, Sundays 12:00 AM",
    ],
    [6, "Sam Rivera", "Saved a script", script(0), "Skips read-only databases"],
    [9, "Jordan Lee", "Changed the criticality", server(12), "Medium → High"],
    [
      20,
      "Chris Nolan",
      "Marked inactive",
      server(22),
      "Decommissioned with the old CRM",
    ],
    [
      23,
      "Alex Morgan",
      "Removed a job",
      server(5),
      "Log backup every 15 minutes",
    ],
    [
      26,
      "DOME",
      "Ran discovery",
      `All ${platform}`,
      `${servers.length} found, 1 new`,
    ],
    [27, "Taylor Kim", `Added a ${noun}`, server(40), "Production, Billing"],
    [
      30,
      "Priya Shah",
      "Changed the application",
      server(18),
      "Reporting → Data Warehouse",
    ],
    [
      45,
      "Sam Rivera",
      "Saved a script",
      script(2),
      "Retries a failed copy to S3",
    ],
    [
      50,
      "Jordan Lee",
      "Updated the cost center",
      server(9),
      "CC-4100 → CC-4200",
    ],
    [70, "Chris Nolan", "Reactivated", server(31), "Back in use for month-end"],
    [74, "Alex Morgan", "Added a job", server(14), "Re-index, Sundays 1:00 AM"],
    [98, "Taylor Kim", "Changed the compliance", server(2), "None → SOX"],
    [120, "Sam Rivera", "Saved a script", script(4), "Larger batch size"],
    [150, "Priya Shah", `Added a ${noun}`, server(44), "UAT, Training"],
    [
      190,
      "Jordan Lee",
      "Updated the owner",
      server(27),
      "Digital → Finance Systems",
    ],
    [240, "Chris Nolan", "Removed a job", server(36), "Old index maintenance"],
    [
      300,
      "Alex Morgan",
      "Marked inactive",
      server(51),
      "Replaced by a new instance",
    ],
  ]
  const result = toEntries(platform, rows)
  cache.set(platform, result)
  return result
}

// Records something done in this session, newest first. Mockup only:
// lost on reload.
export function logPlatformActivity(
  platform: Platform,
  entry: Omit<ActivityEntry, "id" | "time">
) {
  const entries = platformActivity(platform)
  entries.unshift({
    ...entry,
    id: `${platform}-session-${entries.length}`,
    time: new Date(),
  })
}

const [freeze, upgrades, runbook] = announcements
const [taylorPto, chrisPto, , alexPto] = ptoEntries
const [update, storage, failover] = changes

// Changes to the team pages: announcements, on-call, PTO, contacts
// and after-hours changes.
export const teamActivity: ActivityEntry[] = toEntries("team", [
  [2, "Jordan Lee", "Posted an announcement", freeze.title, "Pinned"],
  [
    5,
    "Taylor Kim",
    "Added PTO",
    personName(taylorPto.personId),
    formatDayRange(taylorPto.start, taylorPto.end),
  ],
  [
    8,
    "Alex Morgan",
    "Scheduled a change",
    update.number,
    `${update.title}, ${update.target}`,
  ],
  [
    21,
    "Priya Shah",
    "Swapped on-call",
    "Next week",
    "Alex Morgan ↔ Sam Rivera",
  ],
  [
    26,
    "Sam Rivera",
    "Scheduled a change",
    storage.number,
    `${storage.title}, ${storage.target}`,
  ],
  [30, "Jordan Lee", "Posted an announcement", upgrades.title, ""],
  [
    48,
    "Chris Nolan",
    "Added PTO",
    personName(chrisPto.personId),
    formatDayRange(chrisPto.start, chrisPto.end),
  ],
  [52, "Sam Rivera", "Updated a contact", "Sam Rivera", "Phone number"],
  [
    75,
    "Priya Shah",
    "Scheduled a change",
    failover.number,
    `${failover.title}, ${failover.target}`,
  ],
  [96, "Jordan Lee", "Added a contact", "Casey Brooks", "License manager"],
  [
    120,
    "Alex Morgan",
    "Added PTO",
    personName(alexPto.personId),
    formatDayRange(alexPto.start, alexPto.end),
  ],
  [140, "Jordan Lee", "Posted an announcement", runbook.title, ""],
  [
    190,
    "Taylor Kim",
    "Updated a contact",
    "Taylor Kim",
    "Role: DBA → Senior DBA",
  ],
  [260, "Jordan Lee", "Unpinned an announcement", "Holiday on-call rota", ""],
])
