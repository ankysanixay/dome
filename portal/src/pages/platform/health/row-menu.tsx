import { EllipsisIcon } from "lucide-react"
import { useNavigate } from "react-router-dom"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { HealthArea } from "@/mocks/health"
import { areaNames } from "@/mocks/snoozes"
import {
  counts,
  healthAreas,
  type HealthRow,
} from "@/pages/platform/health/issues"

export type SnoozeActions = {
  onSnooze: (row: HealthRow, area: HealthArea) => void
  onUnsnooze: (row: HealthRow, area: HealthArea) => void
  serverPath: (name: string) => string
}

// Snooze or wake each of a server's problems, or open the server.
export function RowMenu({
  row,
  onSnooze,
  onUnsnooze,
  serverPath,
}: SnoozeActions & { row: HealthRow }) {
  const navigate = useNavigate()
  const problems = healthAreas.filter((area) => counts(area, row.states[area]))
  return (
    // Keeps clicks on the menu from opening the row's page.
    <div onClick={(event) => event.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${row.name}`}
            />
          }
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {problems.length > 0 && (
            <>
              <DropdownMenuGroup>
                <DropdownMenuLabel>Problems</DropdownMenuLabel>
                {problems.map((area) =>
                  row.snoozed[area] ? (
                    <DropdownMenuItem
                      key={area}
                      onClick={() => onUnsnooze(row, area)}
                    >
                      End {areaNames[area]} snooze
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      key={area}
                      onClick={() => onSnooze(row, area)}
                    >
                      Snooze {areaNames[area]}…
                    </DropdownMenuItem>
                  )
                )}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem onClick={() => navigate(serverPath(row.name))}>
            Open server
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
