import type { ReactNode } from "react"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

export type Column<T> = {
  header: string
  cell: (row: T) => ReactNode
  // Short values, such as counts and icons, read better centered.
  align?: "center"
}

// A table where there's room for one, otherwise a list of labelled entries
// headed by the first column.
export function SimpleTable<T>({
  columns,
  rows,
  rowKey,
  empty = "Nothing to show",
}: {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string | number
  empty?: string
}) {
  if (rows.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">{empty}</p>
    )
  }

  const [titleColumn, ...detailColumns] = columns

  return (
    <div className="@container">
      <ul className="divide-y text-sm @2xl:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="py-3 first:pt-0 last:pb-0">
            <div className="font-medium">{titleColumn.cell(row)}</div>
            <dl className="mt-1 grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-y-1">
              {detailColumns.map(({ header, cell }) => (
                <div key={header} className="contents">
                  <dt className="text-muted-foreground">{header}</dt>
                  <dd className="wrap-anywhere">{cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      <div className="hidden @2xl:block">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map(({ header, align }) => (
                <TableHead
                  key={header}
                  className={cn(align === "center" && "text-center")}
                >
                  {header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={rowKey(row)}>
                {columns.map(({ header, cell, align }) => (
                  <TableCell
                    key={header}
                    className={cn(
                      "whitespace-normal",
                      align === "center" && "text-center"
                    )}
                  >
                    {cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
