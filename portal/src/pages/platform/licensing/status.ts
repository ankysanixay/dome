import {
  ArrowDownWideNarrowIcon,
  FlaskConicalIcon,
  KeyRoundIcon,
  ReceiptTextIcon,
  ScalingIcon,
  type LucideIcon,
} from "lucide-react"

import type { LicenseStatus, SavingKind } from "@/mocks/licensing"

// The lozenge for a status, in the dialog header.
export const licenseBadges = {
  "Under-licensed": "destructive-light",
  "Savings opportunity": "neutral-light",
  OK: "neutral-light",
} as const satisfies Record<LicenseStatus, string>

// Higher sorts first: under-licensed, then savings.
export const licenseRank: Record<LicenseStatus, number> = {
  "Under-licensed": 2,
  "Savings opportunity": 1,
  OK: 0,
}

// An icon for each kind of saving. They're all gray: savings are worth a
// look, not a problem.
export const opportunityIcons: Record<SavingKind, LucideIcon> = {
  "Fix billing code": ReceiptTextIcon,
  "Move to Developer": FlaskConicalIcon,
  "Move to Standard": ArrowDownWideNarrowIcon,
  "Use own licenses": KeyRoundIcon,
  "Resize instance": ScalingIcon,
}
