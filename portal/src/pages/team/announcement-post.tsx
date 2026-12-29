import { format } from "date-fns"
import { Link } from "react-router-dom"
import { CheckCheckIcon, CheckIcon, PinIcon } from "lucide-react"

import { Person } from "@/components/person"
import { PersonPopover } from "@/components/person-popover"
import { Badge } from "@/components/reui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { announcementPath } from "@/lib/navigation"
import { formatTime, timeAgo } from "@/lib/dates"
import { toneChip, toneSoft } from "@/lib/tones"
import { cn } from "@/lib/utils"
import { currentUser, findPersonById, personName } from "@/mocks/people"
import {
  acknowledge,
  categoryOf,
  isExpired,
  unread,
  type Announcement,
} from "@/mocks/team"

// An announcement as a post: who wrote it and when, then the headline and the
// text. Compact keeps the text to two lines, for the dashboard card.
//
// The headline opens its page. A preview shows it as text, and the page
// itself leaves it out, since it's the page title.
export type Headline = "link" | "text" | "none"

export function AnnouncementPost({
  announcement,
  compact = false,
  headline = "link",
}: {
  announcement: Announcement
  compact?: boolean
  headline?: Headline
}) {
  const { title, body, authorId, date, pinned, category } = announcement
  const role = findPersonById(authorId)?.title
  const { label, tone } = categoryOf(category)
  return (
    <article className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <PersonPopover id={authorId}>
          <Person
            name={personName(authorId)}
            className="text-sm"
            detail={
              <>
                {role && `${role} · `}
                <time dateTime={date.toISOString()} title={formatTime(date)}>
                  {timeAgo(date)}
                </time>
              </>
            }
          />
        </PersonPopover>
        <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
          {pinned && (
            <Badge variant="primary-light" size="sm">
              <PinIcon />
              Pinned
            </Badge>
          )}
          <Badge size="sm" className={toneChip[tone]}>
            {label}
          </Badge>
        </span>
      </div>
      <div className="flex flex-col gap-1">
        {headline !== "none" && (
          <h3 className={cn("font-semibold", !compact && "text-base")}>
            {headline === "link" ? (
              <Link
                to={announcementPath(announcement.id)}
                className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                {title}
              </Link>
            ) : (
              title
            )}
          </h3>
        )}
        <p
          className={cn(
            "text-sm",
            compact ? "line-clamp-2 text-muted-foreground" : "leading-relaxed"
          )}
        >
          {body}
        </p>
      </div>
    </article>
  )
}

// Who has acknowledged it, who hasn't yet, and an Acknowledge button for
// the user when they haven't.
function ReadReceipts({ announcement }: { announcement: Announcement }) {
  const waiting = unread(announcement)
  const read = announcement.readBy.length
  const mine = !announcement.readBy.includes(currentUser.id)
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t pt-3 text-xs text-muted-foreground">
      <span className="flex min-w-0 flex-wrap items-center gap-x-1">
        <CheckCheckIcon className="size-3.5 shrink-0" />
        {waiting.length ? (
          <>
            Acknowledged by {read} of {read + waiting.length} · Waiting on{" "}
            {waiting.map(({ id, name }, index) => (
              <span key={id}>
                <PersonPopover id={id}>
                  <span data-slot="person-name" className="text-foreground">
                    {name}
                  </span>
                </PersonPopover>
                {index < waiting.length - 1 && ","}
              </span>
            ))}
          </>
        ) : (
          "Everyone has acknowledged it"
        )}
      </span>
      {mine && (
        <Button
          size="sm"
          onClick={() => acknowledge(announcement.id, currentUser.id)}
        >
          <CheckIcon />
          Acknowledge
        </Button>
      )}
    </div>
  )
}

type AnnouncementProps = {
  announcement: Announcement
  compact?: boolean
  headline?: Headline
  // Off on the announcement's own page, which lists them in full.
  receipts?: boolean
}

// The post, then when it expires and who has read it.
function AnnouncementBody({
  announcement,
  compact = false,
  headline = "link",
  receipts = true,
}: AnnouncementProps) {
  const expired = isExpired(announcement)
  return (
    <>
      <AnnouncementPost
        announcement={announcement}
        compact={compact}
        headline={headline}
      />
      {announcement.expires && (
        <p className="text-xs text-muted-foreground">
          {expired ? "Expired" : "Until"}{" "}
          {format(announcement.expires, "MMM d")}
        </p>
      )}
      {receipts && announcement.needsAck && !expired && (
        <ReadReceipts announcement={announcement} />
      )}
    </>
  )
}

// The stripe in the announcement's category color, gray once it expires.
function stripeColor(announcement: Announcement) {
  return isExpired(announcement)
    ? "bg-muted-foreground/40"
    : toneSoft[categoryOf(announcement.category).tone]
}

// An announcement on its own card, marked by a stripe in its category's
// color.
export function AnnouncementCard(props: AnnouncementProps) {
  const expired = isExpired(props.announcement)
  return (
    <Card className={cn("relative pl-1", expired && "opacity-70")}>
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-0 w-1",
          stripeColor(props.announcement)
        )}
      />
      <CardContent className="flex flex-col gap-3">
        <AnnouncementBody {...props} />
      </CardContent>
    </Card>
  )
}

// An announcement as a row in a list inside another card, such as the
// dashboard's, with the stripe at its left.
export function AnnouncementRow(props: AnnouncementProps) {
  return (
    <div
      className={cn(
        "flex gap-3",
        isExpired(props.announcement) && "opacity-70"
      )}
    >
      <span
        aria-hidden
        className={cn(
          "w-1 shrink-0 rounded-full",
          stripeColor(props.announcement)
        )}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <AnnouncementBody {...props} />
      </div>
    </div>
  )
}

// Announcements as rows inside a card, split by dividers.
export function AnnouncementList({
  announcements,
  compact = false,
}: {
  announcements: Announcement[]
  compact?: boolean
}) {
  return (
    <ul className="flex flex-col divide-y">
      {announcements.map((announcement) => (
        <li key={announcement.id} className="py-4 first:pt-0 last:pb-0">
          <AnnouncementRow announcement={announcement} compact={compact} />
        </li>
      ))}
    </ul>
  )
}
