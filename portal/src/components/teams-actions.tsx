import { MessageSquareIcon, PhoneIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// Microsoft Teams deep links. They open the Teams app when it's installed,
// or Teams on the web.
const teamsLink = (kind: "chat" | "call", email: string) =>
  `https://teams.microsoft.com/l/${kind}/0/0?users=${encodeURIComponent(email)}`

// Chat and Call buttons that reach someone in Teams.
export function TeamsActions({ email, name }: { email: string; name: string }) {
  return (
    <div className="flex gap-2">
      {(
        [
          ["chat", "Chat", MessageSquareIcon],
          ["call", "Call", PhoneIcon],
        ] as const
      ).map(([kind, label, Icon]) => (
        <a
          key={kind}
          href={teamsLink(kind, email)}
          target="_blank"
          rel="noreferrer"
          aria-label={`${label} with ${name} in Teams`}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "flex-1"
          )}
        >
          <Icon />
          {label}
        </a>
      ))}
    </div>
  )
}
