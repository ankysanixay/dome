import { ChevronDownIcon, ListFilterIcon, XIcon } from "lucide-react"
import { useMemo, useState } from "react"

import type { ChosenFilters } from "@/components/grid/use-grid"
import { Filters } from "@/components/reui/filters/filters"
import { FilterValuePopover } from "@/components/reui/filters/filters-chip"
import { useFilterActions } from "@/components/reui/filters/filters-context"
import { getFilterField } from "@/components/reui/filters/filters-lib"
import { getFilterOperator } from "@/components/reui/filters/filters-operators"
import {
  createFilterQuery,
  createFilterRule,
  flattenFilterRules,
} from "@/components/reui/filters/filters-query"
import type {
  FilterField,
  FilterOperator,
  FilterQuery,
  FilterRule,
} from "@/components/reui/filters/filters-types"
import { Button } from "@/components/ui/button"

// The one way a grid filters: the row's value is any of the ticked ones.
const operators: FilterOperator[] = [
  { value: "is_any_of", label: "is", arity: "many" },
]

export type GridFilterField = {
  key: string
  title: string
  // How many rows have each value.
  counts: Map<string, number>
  // Off for fields only something else sets, such as a dashboard tile.
  inMenu: boolean
}

const toQuery = (chosen: ChosenFilters): FilterQuery =>
  createFilterQuery(
    Object.entries(chosen)
      .filter(([, values]) => values.length > 0)
      .map(([key, values]) =>
        createFilterRule({
          id: key,
          path: [key],
          operator: "is_any_of",
          value: values,
        })
      )
  )

// The ticked values by field, from the rules that have any.
function toChosen(query: FilterQuery): ChosenFilters {
  const chosen: ChosenFilters = {}
  for (const rule of flattenFilterRules(query)) {
    const values = Array.isArray(rule.value) ? (rule.value as string[]) : []
    if (values.length === 0) continue
    const field = rule.path[0]
    chosen[field] = [...new Set([...(chosen[field] ?? []), ...values])]
  }
  return chosen
}

// Whether two sets of choices filter the same way.
const key = (chosen: ChosenFilters) =>
  JSON.stringify(
    Object.keys(chosen)
      .filter((field) => chosen[field].length > 0)
      .sort()
      .map((field) => [field, [...chosen[field]].sort()])
  )
const same = (a: ChosenFilters, b: ChosenFilters) => key(a) === key(b)

// An applied filter, as Atlassian draws one: a light blue button reading
// "Environment: Production", or "Environment: Production +1", that opens
// the values, and an x that removes it.
function GridChip({ rule }: { rule: FilterRule }) {
  const actions = useFilterActions()
  const field = getFilterField(actions.index, rule.path)
  if (!field) return null
  const operator = getFilterOperator(
    actions.resolveOperators(field),
    rule.operator
  )
  const values = Array.isArray(rule.value) ? (rule.value as string[]) : []
  const shown =
    values.length > 2 ? `${values[0]} +${values.length - 1}` : values.join(", ")
  return (
    <span
      data-slot="filter-chip"
      className="inline-flex h-7 items-stretch overflow-hidden rounded-[3px] bg-primary/10 text-sm text-primary"
    >
      <FilterValuePopover
        rule={rule}
        field={field}
        operator={operator}
        trigger={
          <button
            type="button"
            title={values.join(", ")}
            className="inline-flex cursor-pointer items-center gap-1 ps-2 pe-1.5 font-medium outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            {field.label}
            {shown && (
              <>
                :<span className="font-semibold">{shown}</span>
              </>
            )}
            <ChevronDownIcon className="size-3.5" />
          </button>
        }
      />
      <button
        type="button"
        aria-label={`Remove the ${field.label} filter`}
        disabled={actions.disabled}
        onClick={() => actions.removeNode(rule.id)}
        className="inline-flex cursor-pointer items-center border-s border-primary/15 px-1.5 outline-none hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <XIcon className="size-3.5" />
      </button>
    </span>
  )
}

// ReUI's filter bar: one Filter button, then a removable chip per filter.
// The grid's chosen values stay the source of truth, so anything else that
// sets them, such as a tile or the address, shows up as a chip.
export function GridFilters({
  fields,
  chosen,
  onChange,
}: {
  fields: GridFilterField[]
  chosen: ChosenFilters
  onChange: (chosen: ChosenFilters) => void
}) {
  // A rule being set up has no values yet, so the bar keeps its own query
  // and only reports complete ones.
  const [query, setQuery] = useState(() => toQuery(chosen))
  const [seen, setSeen] = useState(chosen)
  if (seen !== chosen) {
    setSeen(chosen)
    if (!same(chosen, toChosen(query))) setQuery(toQuery(chosen))
  }

  const filterFields = useMemo(
    (): FilterField[] =>
      fields.map(({ key, title, counts, inMenu }) => ({
        id: key,
        label: title,
        type: "multiselect",
        operators,
        defaultOperator: "is_any_of",
        searchable: counts.size > 8,
        sortSelected: "label",
        options: [...counts.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([value, count]) => ({
            value,
            label: value,
            description: count.toLocaleString(),
          })),
        // Name up to three picks; past that the count reads better.
        renderValue: ({ options }) =>
          options.length > 0 && options.length <= 3
            ? options.map((option) => option.label).join(", ")
            : `${options.length} selected`,
        data: { hidden: !inMenu },
      })),
    [fields]
  )

  return (
    <Filters
      fields={filterFields}
      query={query}
      size="sm"
      // Takes the row's spare width, so Columns stays on the right.
      className="min-w-0 flex-1"
      onQueryChange={(next) => {
        setQuery(next)
        const nextChosen = toChosen(next)
        if (!same(nextChosen, chosen)) onChange(nextChosen)
      }}
      showClear
      trigger={
        <Button variant="outline" size="sm">
          <ListFilterIcon />
          Filter
        </Button>
      }
      renderChip={(rule) => <GridChip key={rule.id} rule={rule} />}
    />
  )
}
