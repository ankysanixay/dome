import { CircleCheckIcon, PiggyBankIcon, ShieldAlertIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import type { LicenseStatus } from "@/mocks/licensing"

// A server's license status as a shape, like the health icons on the
// dashboard: only an under-licensed server gets color. A saving is worth a look, not a
// problem, so it stays gray.
const icons = {
  OK: { Icon: CircleCheckIcon, color: "text-muted-foreground" },
  "Savings opportunity": {
    Icon: PiggyBankIcon,
    color: "text-muted-foreground",
  },
  "Under-licensed": { Icon: ShieldAlertIcon, color: "text-destructive" },
} satisfies Record<LicenseStatus, unknown>

export function LicenseStatusIcon({ status }: { status: LicenseStatus }) {
  const { Icon, color } = icons[status]
  return (
    <Icon
      role="img"
      aria-label={status}
      className={cn("size-4 shrink-0", color)}
    >
      <title>{status}</title>
    </Icon>
  )
}
