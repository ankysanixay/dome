import { ConstructionIcon } from "lucide-react"

import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import type { NavPage, NavSection } from "@/lib/navigation"

export function PlaceholderPage({
  section,
  page,
}: {
  section: NavSection
  page: NavPage
}) {
  return (
    <>
      <PageHeader section={section.title} title={page.title} />
      {section.onboarded ? (
        <EmptyState icon={ConstructionIcon} title="Not built yet">
          The {page.title} page is still to come.
        </EmptyState>
      ) : (
        <EmptyState
          icon={section.icon}
          title={`${section.title} isn't onboarded yet`}
        >
          DOME doesn't collect from {section.title} servers yet.
        </EmptyState>
      )}
    </>
  )
}
