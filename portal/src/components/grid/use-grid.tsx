import { useMemo, useState } from "react"
import {
  useTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table"

import { GridFilters } from "@/components/grid/grid-filters"
import {
  dataGridFeatures,
  type DataGridFeatures,
} from "@/components/reui/data-grid/data-grid"
import { useIsMobile } from "@/hooks/use-mobile"
import { matchesSearch } from "@/lib/search"

// A filter button above the grid: a checklist of the values in one column.
// A row with several values, such as failed checks, matches on any of them.
export type GridFilter<T> = {
  key: string
  title: string
  value: (row: T) => string | string[]
  // Off for a filter only something else sets, such as a dashboard tile:
  // it shows as a chip but isn't offered in the Filter menu.
  inMenu?: boolean
}

export type ChosenFilters = Record<string, string[]>

function valuesOf<T>(value: GridFilter<T>["value"], row: T) {
  return [value(row)].flat()
}

// Search, filters, row selection and the starting layout for a GridCard.
// Spread `cardProps` onto the GridCard. The columns and filters must be the
// same arrays on every render.
export function useGrid<T extends object>({
  data,
  columns,
  getRowId,
  filters = [],
  phoneColumns,
  hiddenColumns = [],
  pinStart = [],
  pinEnd = [],
  sorting,
  chosen: controlled,
  onChosenChange,
}: {
  data: T[]
  columns: ColumnDef<DataGridFeatures, T>[]
  getRowId: (row: T) => string
  filters?: GridFilter<T>[]
  // The only columns shown on phones.
  phoneColumns: string[]
  // Columns that start hidden on wider screens; the Columns menu shows them.
  hiddenColumns?: string[]
  // Columns that stay put when scrolling sideways. Phones keep only the
  // start ones they show, so the row menu doesn't take up room.
  pinStart?: string[]
  pinEnd?: string[]
  sorting?: SortingState
  // Pass both to keep the chosen filter values outside, such as in the URL.
  chosen?: ChosenFilters
  onChosenChange?: (chosen: ChosenFilters) => void
}) {
  const isMobile = useIsMobile()
  const [search, setSearch] = useState("")
  const [own, setOwn] = useState<ChosenFilters>({})
  const chosen = controlled ?? own
  const setChosen = onChosenChange ?? setOwn
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})

  const rows = useMemo(
    () =>
      data.filter(
        (row) =>
          matchesSearch(row, search) &&
          filters.every(
            ({ key, value }) =>
              !chosen[key]?.length ||
              valuesOf(value, row).some((one) => chosen[key].includes(one))
          )
      ),
    [data, search, filters, chosen]
  )

  const [initialState] = useState(() => ({
    pagination: { pageIndex: 0, pageSize: 10 },
    sorting: sorting ?? [],
    columnPinning: isMobile
      ? { start: pinStart.filter((id) => phoneColumns.includes(id)), end: [] }
      : { start: pinStart, end: pinEnd },
    columnVisibility: Object.fromEntries(
      columns.map(({ id = "" }) => [
        id,
        isMobile ? phoneColumns.includes(id) : !hiddenColumns.includes(id),
      ])
    ),
  }))

  const table = useTable({
    features: dataGridFeatures,
    columns,
    data: rows,
    getRowId,
    initialState,
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
  })

  // How many rows have each value, by filter.
  const counts = useMemo(
    () =>
      filters.map(({ value }) => {
        const counted = new Map<string, number>()
        for (const row of data)
          for (const one of valuesOf(value, row))
            counted.set(one, (counted.get(one) ?? 0) + 1)
        return counted
      }),
    [data, filters]
  )
  const selectedRows = useMemo(
    () => data.filter((row) => rowSelection[getRowId(row)]),
    [data, rowSelection, getRowId]
  )

  return {
    rows,
    // The rows with their checkbox ticked, including any filtered out.
    selectedRows,
    clearSelection: () => setRowSelection({}),
    cardProps: {
      table,
      recordCount: rows.length,
      search,
      onSearchChange: setSearch,
      filters:
        filters.length > 0 ? (
          <GridFilters
            fields={filters.map(({ key, title, inMenu = true }, i) => ({
              key,
              title,
              counts: counts[i],
              inMenu,
            }))}
            chosen={chosen}
            onChange={setChosen}
          />
        ) : undefined,
      // Whether the rows are narrowed, for the empty message.
      narrowed:
        search.trim() !== "" ||
        Object.values(chosen).some((values) => values.length > 0),
    },
  }
}
