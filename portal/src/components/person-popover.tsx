import type { ReactNode } from "react"
import { BuildingIcon, MailIcon, PhoneIcon } from "lucide-react"
import { Link } from "react-router-dom"

import { ContactLink } from "@/components/contact-link"
import { Person, PersonAvatar } from "@/components/person"
import { PersonStatus } from "@/components/person-status"
import { TeamsActions } from "@/components/teams-actions"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { personPath } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { findPersonById } from "@/mocks/people"

// Someone's name that opens their details from the directory: what they're
// doing now, department, phone and email, and Teams. Their name in the
// popover goes to their profile. IDs the directory doesn't know, such as
// DOME, show as they are.
export function PersonPopover({
  id,
  className,
  children,
}: {
  // Their Entra object ID.
  id: string
  className?: string
  // What to click, the standard Person by default.
  children?: ReactNode
}) {
  const person = findPersonById(id)
  if (!person) return children ?? <Person name={id} />
  const { name } = person

  return (
    <Popover>
      <PopoverTrigger
        aria-label={`${name}: details`}
        className={cn(
          "inline-flex max-w-full min-w-0 cursor-pointer rounded-sm align-top text-left outline-none focus-visible:ring-2 focus-visible:ring-ring hover:[&_[data-slot=person-name]]:underline",
          className
        )}
      >
        {children ?? <Person name={name} />}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-3 p-4">
        <div className="flex items-center gap-3">
          <PersonAvatar name={name} size="lg" />
          <div className="flex min-w-0 flex-col">
            <PopoverTitle
              className="truncate font-semibold text-primary underline-offset-4 hover:underline"
              render={<Link to={personPath(id)} />}
            >
              {name}
            </PopoverTitle>
            <span className="truncate text-xs text-muted-foreground">
              {person.title}
            </span>
          </div>
        </div>
        <PersonStatus id={id} />
        <ul className="flex flex-col gap-2 text-sm">
          <li className="flex items-center gap-2">
            <BuildingIcon className="size-4 shrink-0 text-muted-foreground" />
            {person.department}
          </li>
          <li className="flex items-center gap-2">
            <PhoneIcon className="size-4 shrink-0 text-muted-foreground" />
            <ContactLink type="tel" value={person.phone} />
          </li>
          <li className="flex min-w-0 items-center gap-2">
            <MailIcon className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate">
              <ContactLink type="mailto" value={person.email} />
            </span>
          </li>
        </ul>
        <TeamsActions email={person.email} name={name} />
      </PopoverContent>
    </Popover>
  )
}
