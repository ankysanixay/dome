import { format } from "date-fns"
import {
  EllipsisIcon,
  InboxIcon,
  PenLineIcon,
  PlusIcon,
  TagIcon,
} from "lucide-react"
import { Link, useSearchParams } from "react-router-dom"
import { toast } from "sonner"

import { PageHeader } from "@/components/page-header"
import { SummaryCard } from "@/components/summary-card"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { timeAgo } from "@/lib/dates"
import { announcementPath } from "@/lib/navigation"
import { toneFill } from "@/lib/tones"
import { cn } from "@/lib/utils"
import { currentUser, personName } from "@/mocks/people"
import {
  announcementCategories,
  categoryOf,
  deleteAnnouncement,
  expireNow,
  isExpired,
  setPinned,
  unread,
  useAnnouncements,
  type Announcement,
} from "@/mocks/team"
import { AnnouncementCard } from "@/pages/team/announcement-post"

const newPath = "/announcements/new"

// An announcement's headline, opening its page.
function TitleLink({
  announcement,
  className,
}: {
  announcement: Announcement
  className?: string
}) {
  return (
    <Link
      to={announcementPath(announcement.id)}
      className={cn(
        "rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      {announcement.title}
    </Link>
  )
}

// A small dot in a category's color.
function CategoryDot({ announcement }: { announcement: Announcement }) {
  const { tone } = categoryOf(announcement.category)
  return (
    <span
      aria-hidden
      className={cn(
        "mt-1.5 size-2 shrink-0 rounded-full",
        isExpired(announcement) ? "bg-muted-foreground" : toneFill[tone]
      )}
    />
  )
}

// Announcements that ask the user to acknowledge them and they haven't yet.
// Each title opens the announcement, where the Acknowledge button is.
function ToAcknowledge({ waiting }: { waiting: Announcement[] }) {
  return (
    <SummaryCard title="To acknowledge" icon={InboxIcon} tone="amber">
      {waiting.length ? (
        <ul className="flex flex-col gap-3">
          {waiting.map((announcement) => (
            <li key={announcement.id} className="flex items-start gap-2">
              <CategoryDot announcement={announcement} />
              <span className="flex min-w-0 flex-1 flex-col">
                <TitleLink announcement={announcement} />
                <span className="text-xs text-muted-foreground">
                  From {personName(announcement.authorId)} ·{" "}
                  {timeAgo(announcement.date)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">You're all caught up</p>
      )}
    </SummaryCard>
  )
}

// Acknowledgment progress, with who hasn't acknowledged it on hover.
function ReadProgress({ announcement }: { announcement: Announcement }) {
  const waiting = unread(announcement)
  const total = announcement.readBy.length + waiting.length
  const label = `${announcement.readBy.length} of ${total} acknowledged`
  if (!waiting.length) return <>{label}</>
  return (
    <Tooltip>
      <TooltipTrigger className="cursor-default underline decoration-dotted underline-offset-2">
        {label}
      </TooltipTrigger>
      <TooltipContent>
        Waiting on {waiting.map(({ name }) => name).join(", ")}
      </TooltipContent>
    </Tooltip>
  )
}

function MyAnnouncementMenu({ announcement }: { announcement: Announcement }) {
  const { id, title, pinned } = announcement
  const remove = () => {
    const undo = deleteAnnouncement(id)
    toast.success("Announcement deleted", {
      description: title,
      action: { label: "Undo", onClick: undo },
    })
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Actions for ${title}`}
          />
        }
      >
        <EllipsisIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onClick={() => setPinned(id, !pinned)}>
          {pinned ? "Unpin" : "Pin to the top"}
        </DropdownMenuItem>
        {!isExpired(announcement) && (
          <DropdownMenuItem onClick={() => expireNow(id)}>
            Expire now
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={remove}>
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// What the user has posted, with how far each has been read.
function MyAnnouncements({
  mine,
  viewAll,
}: {
  mine: Announcement[]
  // The list filtered to the user's posts.
  viewAll: string
}) {
  return (
    <SummaryCard
      title="My announcements"
      icon={PenLineIcon}
      tone="indigo"
      path={viewAll}
    >
      {mine.length ? (
        <ul className="flex flex-col gap-3">
          {mine.map((announcement) => {
            const expired = isExpired(announcement)
            return (
              <li key={announcement.id} className="flex items-start gap-2">
                <CategoryDot announcement={announcement} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <TitleLink
                    announcement={announcement}
                    className={cn(expired && "text-muted-foreground")}
                  />
                  <span className="text-xs text-muted-foreground">
                    {[
                      announcement.pinned && "Pinned",
                      announcement.needsAck && !expired && (
                        <ReadProgress key="read" announcement={announcement} />
                      ),
                      announcement.expires &&
                        `${expired ? "Expired" : "Until"} ${format(announcement.expires, "MMM d")}`,
                    ]
                      .filter(Boolean)
                      .flatMap((part, index) =>
                        index ? [" · ", part] : [part]
                      )}
                  </span>
                </span>
                <MyAnnouncementMenu announcement={announcement} />
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-muted-foreground">You haven't posted any</p>
      )}
      <Link
        to={newPath}
        className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
      >
        <PlusIcon className="size-3.5" />
        Post announcement
      </Link>
    </SummaryCard>
  )
}

// Each category with its color and how many current announcements it has.
// Picking one filters the list; picking it again shows everything.
function Categories({
  current,
  selected,
  onSelect,
}: {
  current: Announcement[]
  selected?: string
  onSelect: (category?: string) => void
}) {
  return (
    <SummaryCard title="Categories" icon={TagIcon} tone="teal">
      <ul className="-mx-2 flex flex-col gap-0.5">
        {announcementCategories.map(({ value, label, tone }) => {
          const active = selected === value
          return (
            <li key={value}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(active ? undefined : value)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                  active && "bg-primary/10 font-medium text-primary"
                )}
              >
                <span
                  aria-hidden
                  className={cn("size-2.5 rounded-full", toneFill[tone])}
                />
                <span className="flex-1">{label}</span>
                <span className="text-muted-foreground tabular-nums">
                  {current.filter((item) => item.category === value).length}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </SummaryCard>
  )
}

export function AnnouncementsPage() {
  const announcements = useAnnouncements()
  const [params, setParams] = useSearchParams()
  // Only a known category filters; anything else in the address is ignored.
  const selected = announcementCategories.find(
    ({ value }) => value === params.get("category")
  )?.value
  const onlyMine = params.get("mine") === "1"
  // Both filters live in the address, and each keeps the other.
  const withFilters = (filters: { category?: string; mine?: boolean }) => {
    const next = new URLSearchParams()
    const category = "category" in filters ? filters.category : selected
    const mine = "mine" in filters ? filters.mine : onlyMine
    if (category) next.set("category", category)
    if (mine) next.set("mine", "1")
    return next
  }
  const select = (category?: string) =>
    setParams(withFilters({ category }), { replace: true })
  const showEveryone = () =>
    setParams(withFilters({ mine: false }), { replace: true })

  // Pinned first, then newest. The category counts follow the mine filter.
  const byMine = (list: Announcement[]) =>
    onlyMine ? list.filter(({ authorId }) => authorId === currentUser.id) : list
  const current = announcements
    .filter((item) => !isExpired(item))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned))
  const expired = announcements.filter(isExpired)
  const shown = (list: Announcement[]) =>
    byMine(list).filter((item) => !selected || item.category === selected)
  const waiting = current.filter(
    ({ needsAck, readBy }) => needsAck && !readBy.includes(currentUser.id)
  )
  const mine = announcements.filter(
    ({ authorId }) => authorId === currentUser.id
  )

  return (
    <>
      <PageHeader section="Team" title="Announcements">
        <Link to={newPath} className={buttonVariants()}>
          <PlusIcon />
          Post announcement
        </Link>
      </PageHeader>
      {/* On wide screens the list fills the left and the cards stack on the
          right. On narrow ones, To acknowledge comes first, so what needs the
          user is on top, and the rest follows the list. */}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:grid-rows-[auto_1fr]">
        <div className="min-w-0 xl:col-start-2 xl:row-start-1">
          <ToAcknowledge waiting={waiting} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 xl:col-start-1 xl:row-span-2 xl:row-start-1">
          {onlyMine && (
            <p className="text-sm text-muted-foreground">
              Showing your announcements ·{" "}
              <button
                type="button"
                onClick={showEveryone}
                className="relative font-medium text-primary hover:underline pointer-coarse:after:absolute pointer-coarse:after:-inset-3"
              >
                Show everyone's
              </button>
            </p>
          )}
          {shown(current).map((announcement) => (
            <AnnouncementCard
              key={announcement.id}
              announcement={announcement}
            />
          ))}
          {(selected || onlyMine) && !shown(current).length && (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              {[
                "No current",
                selected && categoryOf(selected).label.toLowerCase(),
                "announcements",
                onlyMine && "from you",
              ]
                .filter(Boolean)
                .join(" ")}
            </p>
          )}
          {shown(expired).length > 0 && (
            <section
              aria-labelledby="expired-heading"
              className="flex flex-col gap-4"
            >
              <h2
                id="expired-heading"
                className="pt-2 text-base font-semibold text-muted-foreground"
              >
                Expired
              </h2>
              {shown(expired).map((announcement) => (
                <AnnouncementCard
                  key={announcement.id}
                  announcement={announcement}
                />
              ))}
            </section>
          )}
        </div>
        <aside
          aria-label="Your announcements and categories"
          className="flex min-w-0 flex-col gap-4 xl:col-start-2 xl:row-start-2"
        >
          <MyAnnouncements
            mine={mine}
            viewAll={`/announcements?${withFilters({ mine: true })}`}
          />
          <Categories
            current={byMine(current)}
            selected={selected}
            onSelect={select}
          />
        </aside>
      </div>
    </>
  )
}
