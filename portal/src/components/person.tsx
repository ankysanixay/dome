import type { ReactNode } from "react"
import { DatabaseIcon } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { toneChip, type Tone } from "@/lib/tones"
import { cn } from "@/lib/utils"
import { findPerson } from "@/mocks/people"

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

// The same person always gets the same color.
const fallbackTones: Tone[] = ["indigo", "teal", "amber", "rose", "sky"]
function toneFor(name: string) {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return fallbackTones[Math.abs(hash) % fallbackTones.length]
}

// A profile photo, or the person's initials when there isn't one or it fails to load.
export function PersonAvatar({
  name,
  size = "sm",
  className,
}: {
  name: string
  size?: "sm" | "default" | "lg"
  className?: string
}) {
  // DOME itself shows in logs for what it does on its own, such as discovery.
  if (name === "DOME") {
    return (
      <Avatar size={size} className={className}>
        <AvatarFallback className="bg-primary text-primary-foreground">
          <DatabaseIcon className="size-[55%]" />
        </AvatarFallback>
      </Avatar>
    )
  }
  const photo = findPerson(name)?.photo
  return (
    <Avatar size={size} className={className}>
      {photo && <AvatarImage src={photo} alt="" />}
      <AvatarFallback
        className={cn(
          "font-semibold group-data-[size=sm]/avatar:text-[0.625rem]",
          toneChip[toneFor(name)]
        )}
      >
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  )
}

type PersonProps = {
  name: string
  // Replaces the title line, such as with a time or an email.
  detail?: ReactNode
  size?: "default" | "lg"
  // One line with a small avatar, for grids and bylines.
  inline?: boolean
  className?: string
  // With inline, replaces the name, for a byline such as "Name: comment".
  children?: ReactNode
}

// The standard way to show someone: their photo, then their name with their
// title from the directory underneath. Names the directory doesn't know, such
// as DOME itself, show without a title.
export function Person({
  name,
  detail,
  size = "default",
  inline = false,
  className,
  children,
}: PersonProps) {
  if (inline) {
    return (
      <span className={cn("flex min-w-0 items-center gap-2", className)}>
        <PersonAvatar name={name} size="sm" />
        <span className="min-w-0 truncate">{children ?? name}</span>
      </span>
    )
  }

  const subtitle = detail ?? findPerson(name)?.title
  return (
    <span
      className={cn(
        "flex min-w-0 items-center",
        size === "lg" ? "gap-3" : "gap-2.5",
        className
      )}
    >
      <PersonAvatar name={name} size={size} />
      <span className="flex min-w-0 flex-col">
        <span
          data-slot="person-name"
          className="truncate font-medium text-foreground"
        >
          {name}
        </span>
        {subtitle && (
          <span className="truncate text-xs font-normal text-muted-foreground">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  )
}
