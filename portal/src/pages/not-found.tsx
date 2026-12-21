import { SearchXIcon } from "lucide-react"
import { Link } from "react-router-dom"

import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"

export function NotFoundPage() {
  return (
    <>
      <h1 className="text-[1.75rem] leading-8 font-medium tracking-tight">
        Page not found
      </h1>
      <EmptyState icon={SearchXIcon} title="There's no page at this address">
        <Button className="mt-2" render={<Link to="/" />} nativeButton={false}>
          Back to Team
        </Button>
      </EmptyState>
    </>
  )
}
