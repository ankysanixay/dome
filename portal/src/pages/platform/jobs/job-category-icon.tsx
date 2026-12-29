import {
  ActivityIcon,
  ArchiveIcon,
  SettingsIcon,
  ShieldIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react"

import type { JobCategory } from "@/mocks/job-library"

const icons: Record<JobCategory, LucideIcon> = {
  Backup: ArchiveIcon,
  Maintenance: WrenchIcon,
  Monitoring: ActivityIcon,
  Security: ShieldIcon,
  General: SettingsIcon,
}

// What kind of job it is, in gray: color stays for problems.
export function JobCategoryIcon({ category }: { category: JobCategory }) {
  const Icon = icons[category]
  return (
    <Icon
      aria-label={category}
      role="img"
      className="size-4 shrink-0 text-muted-foreground"
    />
  )
}
