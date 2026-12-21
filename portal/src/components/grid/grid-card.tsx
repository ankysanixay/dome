import type { ReactNode } from "react"
import { Columns3Icon, SearchIcon, XIcon } from "lucide-react"

import {
  DataGrid,
  DataGridContainer,
  type DataGridTableInstance,
} from "@/components/reui/data-grid/data-grid"
import { DataGridColumnVisibility } from "@/components/reui/data-grid/data-grid-column-visibility"
import { DataGridPagination } from "@/components/reui/data-grid/data-grid-pagination"
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area"
import { DataGridTable } from "@/components/reui/data-grid/data-grid-table"
import { Button } from "@/components/ui/button"
import { Card, CardFooter, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

// A data grid with search, filters and a column picker above it and paging
// below. The page owns the table and does the searching and filtering.
export function GridCard<T extends object>({
  table,
  recordCount,
  noun,
  search,
  onSearchChange,
  filters,
  actions,
  onRowClick,
  narrowed = true,
  autoWidth = false,
}: {
  table: DataGridTableInstance<T>
  recordCount: number
  // Plural, such as "instances".
  noun: string
  search: string
  onSearchChange: (search: string) => void
  filters?: ReactNode
  actions?: ReactNode
  // Opens the row's page when any part of the row is clicked.
  onRowClick?: (row: T) => void
  // Whether search or filters are hiding rows.
  narrowed?: boolean
  // Sizes each column to fit its content, ReUI's automatic table layout,
  // instead of set widths the user can drag.
  autoWidth?: boolean
}) {
  return (
    <DataGrid
      table={table}
      recordCount={recordCount}
      onRowClick={onRowClick}
      emptyMessage={
        narrowed ? `No ${noun} match your search or filters` : `No ${noun} yet`
      }
      tableLayout={{
        columnsPinnable: true,
        columnsResizable: !autoWidth,
        width: autoWidth ? "auto" : undefined,
        columnsMovable: true,
        columnsVisibility: true,
      }}
      tableClassNames={{
        // One line per row, so automatic widths scroll rather than wrap.
        base: cn(
          "text-xs [&_th_button]:text-xs",
          autoWidth &&
            "[&_td]:whitespace-nowrap [&_td]:px-2 [&_td_*]:max-w-none [&_th]:whitespace-nowrap [&_th]:px-2"
        ),
        // Plain bold headers over a heavier line, as Confluence's tables.
        headerRow:
          "[&>th]:border-b-2 [&>th]:font-semibold [&>th]:text-secondary-foreground [&>th[data-pinned]]:bg-card [&_th_button]:font-semibold [&_th_button]:text-secondary-foreground",
      }}
    >
      {/* Isolated so pinned columns stay below the page header. */}
      <Card className="isolate gap-0 pt-0">
        <CardHeader className="flex flex-wrap items-start gap-2.5 border-b py-4">
          <div className="relative max-sm:w-full">
            <SearchIcon className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label={`Search ${noun}`}
              placeholder="Search all columns"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              className="h-7 px-9 sm:w-56 md:text-xs"
            />
            {search && (
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Clear search"
                className="absolute end-1 top-1/2 -translate-y-1/2 pointer-coarse:end-0"
                onClick={() => onSearchChange("")}
              >
                <XIcon />
              </Button>
            )}
          </div>
          {filters}
          <div className="flex gap-2.5 sm:ml-auto">
            <DataGridColumnVisibility
              table={table}
              trigger={
                <Button variant="outline" size="sm">
                  <Columns3Icon />
                  Columns
                </Button>
              }
            />
            {actions}
          </div>
        </CardHeader>
        <DataGridContainer className="rounded-none border-0">
          <DataGridScrollArea className="w-full">
            <DataGridTable />
          </DataGridScrollArea>
        </DataGridContainer>
        <CardFooter className="py-2.5 text-xs **:text-xs">
          <DataGridPagination sizes={[10, 25, 50, 100]} />
        </CardFooter>
      </Card>
    </DataGrid>
  )
}
