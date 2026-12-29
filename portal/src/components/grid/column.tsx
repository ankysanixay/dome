import type { ReactNode } from "react"
import type { ColumnDef } from "@tanstack/react-table"

import { StatusDot } from "@/components/grid/cells"
import type { DataGridFeatures } from "@/components/reui/data-grid/data-grid"
import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header"
import {
  DataGridTableRowSelect,
  DataGridTableRowSelectAll,
} from "@/components/reui/data-grid/data-grid-table"
import { abbreviate } from "@/lib/abbreviate"
import { cn } from "@/lib/utils"

// A single-line column that shortens common values, such as Production.
export function gridColumn<T extends object>(
  key: keyof T & string,
  title: string,
  size: number,
  {
    fullTitle = title,
    centered = false,
    cell,
  }: {
    // Shown in the list of columns when the heading is shortened.
    fullTitle?: string
    centered?: boolean
    cell?: (item: T) => ReactNode
  } = {}
): ColumnDef<DataGridFeatures, T> {
  return {
    id: key,
    accessorFn: (item) => item[key],
    size,
    meta: {
      headerTitle: fullTitle,
      headerClassName: centered
        ? "[&_div]:ms-0 [&_div]:justify-center"
        : undefined,
    },
    header: ({ column }) => (
      <DataGridColumnHeader title={title} visibility column={column} />
    ),
    cell: ({ row }) => {
      if (cell) {
        return (
          <div className={centered ? "flex justify-center" : undefined}>
            {cell(row.original)}
          </div>
        )
      }
      const value = String(row.original[key] || "—")
      const short = abbreviate(value)
      return (
        <div
          className={cn("truncate", centered && "text-center")}
          title={short === value ? undefined : value}
        >
          {short}
        </div>
      )
    },
  }
}

// Checkboxes for picking rows, such as for a bulk action.
export function selectColumn<T extends object>(): ColumnDef<
  DataGridFeatures,
  T
> {
  return {
    id: "select",
    header: () => <DataGridTableRowSelectAll />,
    cell: ({ row }) => <DataGridTableRowSelect row={row} />,
    size: 40,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
  }
}

// A row's status as a colored dot, such as green for Healthy.
export function statusColumn<T extends { status: string }>(
  colors: Record<T["status"], string>
) {
  return gridColumn<T>("status" as keyof T & string, "Status", 85, {
    centered: true,
    cell: ({ status }) => (
      <StatusDot label={status} color={colors[status as T["status"]]} />
    ),
  })
}
