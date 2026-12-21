import { useId, useState, type FormEvent } from "react"
import { format, parseISO } from "date-fns"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { DetailSection } from "@/components/detail-section"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { toneFill } from "@/lib/tones"
import { cn } from "@/lib/utils"
import { currentUser } from "@/mocks/people"
import {
  announcementCategories,
  postAnnouncement,
  type AnnouncementCategory,
} from "@/mocks/team"
import { AnnouncementCard } from "@/pages/team/announcement-post"

const back = "/announcements"

// Posts an announcement to the team. The category sets its color; it can
// stay pinned at the top, expire on a day, and ask everyone to confirm
// they've read it.
export default function NewAnnouncementPage() {
  const navigate = useNavigate()
  const id = useId()
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [category, setCategory] = useState<AnnouncementCategory>("general")
  const [pinned, setPinned] = useState(false)
  const [needsAck, setNeedsAck] = useState(false)
  const [expires, setExpires] = useState("")

  const draft = {
    title: title.trim() || "Headline",
    body: body.trim() || "What the team needs to know.",
    authorId: currentUser.id,
    category,
    pinned,
    needsAck,
    expires: expires ? parseISO(expires) : undefined,
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    postAnnouncement({ ...draft, title: title.trim(), body: body.trim() })
    toast.success("Announcement posted")
    navigate(back)
  }

  return (
    <>
      <PageHeader
        section="Team"
        crumbs={[{ label: "Announcements", to: back }]}
        title="Post announcement"
      />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <DetailSection title="Announcement">
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-title`}>Headline</Label>
              <Input
                id={`${id}-title`}
                required
                pattern=".*\S.*"
                maxLength={100}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                autoFocus
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-body`}>Text</Label>
              <Textarea
                id={`${id}-body`}
                required
                rows={4}
                maxLength={600}
                value={body}
                onChange={(event) => setBody(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label id={`${id}-category`}>Category</Label>
              <RadioGroup
                aria-labelledby={`${id}-category`}
                value={category}
                onValueChange={(value) =>
                  setCategory(value as AnnouncementCategory)
                }
                className="grid-cols-2"
              >
                {announcementCategories.map(({ value, label, tone }) => (
                  <Label
                    key={value}
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 font-normal",
                      category === value && "border-primary bg-primary/5"
                    )}
                  >
                    <RadioGroupItem value={value} />
                    <span
                      aria-hidden
                      className={cn("size-3 rounded-full", toneFill[tone])}
                    />
                    {label}
                  </Label>
                ))}
              </RadioGroup>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-expires`}>
                Expires{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </Label>
              <Input
                id={`${id}-expires`}
                type="date"
                min={format(new Date(), "yyyy-MM-dd")}
                value={expires}
                onChange={(event) => setExpires(event.target.value)}
                className="w-48"
              />
              <p className="text-xs text-muted-foreground">
                After this day it moves to Expired and leaves the dashboard.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <Label className="font-normal">
                <Checkbox
                  checked={pinned}
                  onCheckedChange={(checked) => setPinned(checked)}
                />
                Pin to the top
              </Label>
              <Label className="font-normal">
                <Checkbox
                  checked={needsAck}
                  onCheckedChange={(checked) => setNeedsAck(checked)}
                />
                Ask the team to confirm they've read it
              </Label>
            </div>
            <div className="flex justify-end gap-2 border-t pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate(back)}
              >
                Cancel
              </Button>
              <Button type="submit">Post</Button>
            </div>
          </form>
        </DetailSection>
        <section
          aria-labelledby={`${id}-preview`}
          className="flex flex-col gap-3"
        >
          <h2 id={`${id}-preview`} className="text-base font-semibold">
            Preview
          </h2>
          <AnnouncementCard
            headline="text"
            announcement={{
              ...draft,
              id: "preview",
              date: new Date(),
              readBy: [currentUser.id],
            }}
          />
        </section>
      </div>
    </>
  )
}
