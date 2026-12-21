import {
  ArrowDownWideNarrowIcon,
  FlaskConicalIcon,
  KeyRoundIcon,
  ReceiptTextIcon,
  ScalingIcon,
  type LucideIcon,
} from "lucide-react"

import type { Tone } from "@/lib/tones"
import type { LicenseStatus, SavingKind } from "@/mocks/licensing"

export const licenseColors: Record<LicenseStatus, string> = {
  "At risk": "bg-destructive",
  "Savings opportunity": "bg-info",
  OK: "bg-success",
}

// The lozenge for a status, in the dialog header.
export const licenseBadges = {
  "At risk": "destructive-light",
  "Savings opportunity": "info-light",
  OK: "success-light",
} as const satisfies Record<LicenseStatus, string>

// Higher sorts first: risks, then savings.
export const licenseRank: Record<LicenseStatus, number> = {
  "At risk": 2,
  "Savings opportunity": 1,
  OK: 0,
}

// An icon and color for each kind of saving.
export const opportunityIcons: Record<
  SavingKind,
  { icon: LucideIcon; tone: Tone }
> = {
  "Fix billing code": { icon: ReceiptTextIcon, tone: "rose" },
  "Move to Developer": { icon: FlaskConicalIcon, tone: "sky" },
  "Move to Standard": { icon: ArrowDownWideNarrowIcon, tone: "amber" },
  "Use own licenses": { icon: KeyRoundIcon, tone: "indigo" },
  "Resize instance": { icon: ScalingIcon, tone: "teal" },
}

// Colors for the edition a billing code bills for.
export const editionTones: Record<string, Tone> = {
  Enterprise: "indigo",
  Standard: "teal",
  Web: "sky",
}
