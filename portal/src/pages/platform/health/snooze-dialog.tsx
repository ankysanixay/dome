import { addDays, format, parseISO } from "date-fns"
import { useId, useState, type FormEvent } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { HealthArea } from "@/mocks/health"
import { currentUser } from "@/mocks/people"
import type { Platform } from "@/mocks/platforms"
import { areaNames, snooze } from "@/mocks/snoozes"

export type SnoozeTarget = { server: string; area: HealthArea }

// Takes one problem off Action Required until a date, with a reason, which
// the Activity log keeps.
export function SnoozeDialog({
  platform,
  target,
  onClose,
}: {
  platform: Platform
  target: SnoozeTarget | null
  onClose: () => void
}) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {target && (
          <>
            <DialogHeader>
              <DialogTitle>
                Snooze {areaNames[target.area]} on {target.server}
              </DialogTitle>
              <DialogDescription>
                It stays in the {areaNames[target.area]} column, faded, but
                leaves Action Required until the date you pick.
              </DialogDescription>
            </DialogHeader>
            <SnoozeForm
              key={`${target.server}/${target.area}`}
              platform={platform}
              target={target}
              onDone={onClose}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function SnoozeForm({
  platform,
  target,
  onDone,
}: {
  platform: Platform
  target: SnoozeTarget
  onDone: () => void
}) {
  const id = useId()
  const today = format(new Date(), "yyyy-MM-dd")
  const [until, setUntil] = useState(
    format(addDays(new Date(), 7), "yyyy-MM-dd")
  )
  const [reason, setReason] = useState("")

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Through the end of the chosen day.
    const end = addDays(parseISO(until), 1)
    snooze(platform, {
      ...target,
      until: end,
      reason: reason.trim(),
      byId: currentUser.id,
    })
    toast.success(`Snoozed ${areaNames[target.area]} on ${target.server}`)
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-until`}>Until</Label>
        <Input
          id={`${id}-until`}
          type="date"
          required
          min={today}
          value={until}
          onChange={(event) => setUntil(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-reason`}>Reason</Label>
        <Textarea
          id={`${id}-reason`}
          required
          placeholder="Such as: Development server, encryption not needed"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!reason.trim()}>
          Snooze
        </Button>
      </DialogFooter>
    </form>
  )
}
