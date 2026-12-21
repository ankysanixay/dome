import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { useNavigate } from "react-router-dom"
import { SearchIcon } from "lucide-react"

import { Input } from "@/components/ui/input"
import type { SearchResult } from "@/components/layout/search-index"
import { SectionLabel } from "@/components/section-label"
import { matchesSearch } from "@/lib/search"
import { cn } from "@/lib/utils"

type Result = SearchResult

// Most results shown of each kind.
const LIMIT = 5

function search(index: Result[], query: string): Result[] {
  if (query.trim() === "") return []
  const matches = index.filter(({ title, detail }) =>
    matchesSearch({ title, detail }, query.trim())
  )
  return (["Pages", "Servers", "Scripts"] as const).flatMap((kind) =>
    matches.filter((result) => result.kind === kind).slice(0, LIMIT)
  )
}

// The search box in the top bar. "/" focuses it from anywhere.
export function GlobalSearch() {
  const navigate = useNavigate()
  // Built on first focus, so the page loads without the sample data.
  const [index, setIndex] = useState<Result[]>()
  const loadIndex = () => {
    if (index) return
    void import("@/components/layout/search-index").then((module) =>
      setIndex(module.buildSearchIndex())
    )
  }
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(closing.current), [])
  const results = useMemo(
    () => (index ? search(index, query) : []),
    [index, query]
  )

  useEffect(() => {
    const focus = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (
        event.key === "/" &&
        !target.closest("input, textarea, [contenteditable], .monaco-editor")
      ) {
        event.preventDefault()
        input.current?.focus()
      }
    }
    document.addEventListener("keydown", focus)
    return () => document.removeEventListener("keydown", focus)
  }, [])

  const go = (result: Result) => {
    navigate(result.path)
    setQuery("")
    setOpen(false)
    input.current?.blur()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      const step = event.key === "ArrowDown" ? 1 : -1
      setActive((active + step + results.length) % Math.max(1, results.length))
    } else if (event.key === "Enter" && results[active]) {
      go(results[active])
    } else if (event.key === "Escape") {
      setOpen(false)
      input.current?.blur()
    }
  }

  const showResults = open && query.trim() !== ""

  return (
    <div className="relative">
      <SearchIcon
        aria-hidden
        className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        ref={input}
        role="combobox"
        aria-label="Search pages, servers and scripts"
        aria-expanded={showResults}
        aria-controls="global-search-results"
        aria-activedescendant={
          showResults && results[active] ? `global-search-${active}` : undefined
        }
        placeholder="Search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => {
          clearTimeout(closing.current)
          loadIndex()
          setOpen(true)
        }}
        // Late enough that a click on a result lands first.
        onBlur={() => {
          closing.current = setTimeout(() => setOpen(false), 150)
        }}
        onKeyDown={onKeyDown}
        className="h-8 w-9 bg-muted ps-8 pe-1 transition-[width] placeholder:text-transparent focus-visible:w-36 focus-visible:bg-background focus-visible:placeholder:text-muted-foreground sm:w-40 sm:pe-7 sm:placeholder:text-muted-foreground sm:focus-visible:w-72 md:text-sm lg:w-56"
      />
      {!open && (
        <kbd
          aria-hidden
          className="pointer-events-none absolute end-2 top-1/2 -translate-y-1/2 rounded-md border px-1 text-[10px] text-muted-foreground max-sm:hidden"
        >
          /
        </kbd>
      )}
      {showResults && (
        <div
          id="global-search-results"
          role="listbox"
          aria-label="Search results"
          className="absolute end-0 top-full z-50 mt-1 max-h-[70vh] w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto rounded-md border bg-popover py-1 text-popover-foreground shadow-overlay"
        >
          {results.length === 0 ? (
            <p className="px-3 py-4 text-center text-sm text-muted-foreground">
              {index ? `Nothing matches "${query.trim()}"` : "Searching…"}
            </p>
          ) : (
            results.map((result, i) => {
              const Icon = result.icon
              const first = i === 0 || results[i - 1].kind !== result.kind
              return (
                <div key={`${result.kind}-${result.path}`}>
                  {first && (
                    <SectionLabel as="p" className="px-3 pt-2 pb-1">
                      {result.kind}
                    </SectionLabel>
                  )}
                  <div
                    id={`global-search-${i}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => go(result)}
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 px-3 py-1.5",
                      i === active && "bg-accent text-accent-foreground"
                    )}
                  >
                    <Icon
                      aria-hidden
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">
                        {result.title}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {result.detail}
                      </span>
                    </span>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
