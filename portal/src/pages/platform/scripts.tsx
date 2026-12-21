import { useMemo, useState } from "react"
import {
  HistoryIcon,
  PlusIcon,
  SaveIcon,
  SearchIcon,
  UndoIcon,
} from "lucide-react"
import { useSearchParams } from "react-router-dom"
import { toast } from "sonner"

import { CodeDiff, CodeEditor } from "@/components/code-editor"
import { DetailList } from "@/components/detail-list"
import { DetailSection } from "@/components/detail-section"
import { IconChip } from "@/components/icon-chip"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/reui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SectionLabel } from "@/components/section-label"
import { Person } from "@/components/person"
import { formatTime } from "@/lib/dates"
import { plural } from "@/lib/format"
import { navPage } from "@/lib/navigation"
import { matchesSearch } from "@/lib/search"
import { cn } from "@/lib/utils"
import type { Platform } from "@/mocks/platforms"
import { defaultSchedule, useServerJobs } from "@/mocks/job-assignments"
import {
  jobCategories,
  jobLibrary,
  saveScript,
  versionLabel,
  type JobCategory,
  type JobDefinition,
  type ScriptVersion,
} from "@/mocks/job-library"

const ALL = "all"

const languageNames: Record<JobDefinition["language"], string> = {
  sql: "SQL",
  pgsql: "PL/pgSQL",
  shell: "Bash",
  powershell: "PowerShell",
}

function useServerCount(definition: JobDefinition) {
  const jobs = useServerJobs(definition.platform)
  // Thousands of server jobs, so not on every keystroke in the editor.
  return useMemo(
    () =>
      jobs.filter(({ definitionId }) => definitionId === definition.id).length,
    [jobs, definition.id]
  )
}

function DefinitionList({
  definitions,
  category,
  onCategoryChange,
  selected,
  edited,
  onSelect,
}: {
  definitions: JobDefinition[]
  // Undefined for all of them.
  category?: JobCategory
  onCategoryChange: (category?: JobCategory) => void
  selected: JobDefinition
  // Ids with unsaved changes.
  edited: Set<string>
  onSelect: (definition: JobDefinition) => void
}) {
  const [search, setSearch] = useState("")
  const count = (value: JobCategory) =>
    definitions.filter((definition) => definition.category === value).length
  const categoryItems = [
    { value: ALL, label: `All categories (${definitions.length})` },
    ...jobCategories.map((value) => ({
      value,
      label: `${value} (${count(value)})`,
    })),
  ]
  const shown = definitions.filter(
    (definition) =>
      (!category || definition.category === category) &&
      matchesSearch(
        {
          name: definition.name,
          type: definition.type,
          versions: versionLabel(definition),
          controlM: definition.controlM,
        },
        search
      )
  )

  return (
    <Card className="gap-2 py-3">
      <div className="px-3">
        <Select
          items={categoryItems}
          value={category ?? ALL}
          onValueChange={(value) =>
            onCategoryChange(value === ALL ? undefined : (value as JobCategory))
          }
        >
          <SelectTrigger
            size="sm"
            aria-label="Category"
            className="w-full text-xs"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {categoryItems.map(({ value, label }) => (
              <SelectItem
                key={value}
                value={value}
                disabled={value !== ALL && !count(value as JobCategory)}
                className="text-xs"
              >
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="relative px-3">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-5.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Search scripts"
          placeholder="Search scripts..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-8 ps-7 text-xs"
        />
      </div>
      <nav
        aria-label="Jobs"
        className="flex max-h-72 flex-col gap-3 overflow-y-auto px-3 lg:max-h-[calc(100dvh-14rem)]"
      >
        {jobCategories.map((group) => {
          const items = shown.filter(
            (definition) => definition.category === group
          )
          if (!items.length) return null
          return (
            <div key={group} className="flex flex-col gap-1">
              {/* One category needs no heading. */}
              {!category && (
                <SectionLabel as="h2" className="px-2 pt-2">
                  {group}
                </SectionLabel>
              )}
              <ul className="flex flex-col gap-0.5">
                {items.map((definition) => (
                  <li key={definition.id}>
                    <button
                      type="button"
                      aria-current={
                        definition === selected ? "true" : undefined
                      }
                      onClick={() => onSelect(definition)}
                      className={cn(
                        "flex w-full flex-col rounded-md px-2 py-1.5 text-left text-xs outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                        definition === selected && "bg-muted"
                      )}
                    >
                      <span className="flex items-center gap-1.5 font-medium">
                        <span className="truncate">{definition.name}</span>
                        {edited.has(definition.id) && (
                          <Badge variant="warning-light" size="xs">
                            Edited
                          </Badge>
                        )}
                      </span>
                      <span className="truncate text-muted-foreground">
                        {definition.type} · {versionLabel(definition)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
        {!shown.length && (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">
            No jobs match.
          </p>
        )}
      </nav>
    </Card>
  )
}

function HistoryTab({
  definition,
  onRestore,
}: {
  definition: JobDefinition
  onRestore: (version: ScriptVersion) => void
}) {
  const [current, ...older] = definition.history
  const [shownVersion, setComparing] = useState<ScriptVersion | undefined>(
    older[0]
  )

  return (
    <div className="grid gap-3 xl:grid-cols-[15rem_minmax(0,1fr)]">
      <ol className="flex flex-col gap-1 text-xs">
        {definition.history.map((version) => (
          <li key={version.number}>
            <button
              type="button"
              disabled={version === current}
              aria-current={version === shownVersion ? "true" : undefined}
              onClick={() => setComparing(version)}
              className={cn(
                "flex w-full flex-col rounded-md border px-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring enabled:hover:bg-muted",
                version === shownVersion && "bg-muted"
              )}
            >
              <span className="flex items-center justify-between gap-2 font-medium">
                v{version.number}
                {version === current && (
                  <Badge variant="success-light" size="sm">
                    Current
                  </Badge>
                )}
              </span>
              <span>{version.comment}</span>
              <Person
                name={version.savedBy}
                detail={formatTime(version.savedAt)}
                className="mt-1.5"
              />
            </button>
          </li>
        ))}
      </ol>
      {shownVersion ? (
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              Changes from v{shownVersion.number} to v{current.number} (current)
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onRestore(shownVersion)}
            >
              <UndoIcon />
              Restore v{shownVersion.number}
            </Button>
          </div>
          <div className="h-[28rem] overflow-hidden rounded-md border">
            <CodeDiff
              path={`diff/${definition.id}.${definition.language}`}
              language={definition.language}
              original={shownVersion.script}
              modified={current.script}
            />
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          This is the only version so far.
        </p>
      )}
    </div>
  )
}

function SettingsTab({ definition }: { definition: JobDefinition }) {
  return (
    <div className="flex flex-col gap-4">
      <DetailSection>
        <DetailList
          details={[
            ["Control-M job", definition.controlM],
            ["Schedule", defaultSchedule(definition)],
            ["Batch size", `${definition.batchSize} servers at a time`],
            ["Runs on", versionLabel(definition)],
            ["Language", languageNames[definition.language]],
            ["Category", definition.category],
          ]}
        />
      </DetailSection>
      <DetailSection title="Parameters" className="gap-2">
        <p className="text-xs text-muted-foreground">
          {definition.language === "shell"
            ? "Set as environment variables before the script runs."
            : "Set as sqlcmd variables, written $(Name) in the script."}
        </p>
        {definition.parameters.length ? (
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 font-mono text-xs">
            {definition.parameters.map(([name, value]) => (
              <div key={name} className="contents">
                <dt className="text-muted-foreground">{name}</dt>
                <dd className="break-all">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-xs">None</p>
        )}
      </DetailSection>
    </div>
  )
}

function ScriptList({ platform }: { platform: Platform }) {
  const definitions = jobLibrary[platform]
  const [params, setParams] = useSearchParams()
  const category = jobCategories.find(
    (value) => value === params.get("category")
  )
  const selected =
    definitions.find(({ id }) => id === params.get("script")) ??
    definitions.find((definition) => definition.category === category) ??
    definitions[0]
  const [tab, setTab] = useState("script")
  // Unsaved scripts by definition id.
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [comment, setComment] = useState("")
  // Bumped after saving, since saving changes the sample data in place.
  const [, setSaves] = useState(0)

  const page = navPage(platform, "Scripts")
  const servers = useServerCount(selected)
  const current = selected.history[0]
  const draft = drafts[selected.id]
  const isDirty = draft !== undefined && draft !== current.script
  const edited = useMemo(
    () =>
      new Set(
        Object.keys(drafts).filter(
          (id) =>
            drafts[id] !==
            definitions.find((definition) => definition.id === id)?.history[0]
              .script
        )
      ),
    [drafts, definitions]
  )

  const setDraft = (script: string | undefined) =>
    setDrafts((previous) => {
      const next = { ...previous }
      if (script === undefined) delete next[selected.id]
      else next[selected.id] = script
      return next
    })

  function save() {
    if (!isDirty) return
    const version = saveScript(selected, draft, comment.trim() || "No comment")
    setDraft(undefined)
    setComment("")
    setSaves((count) => count + 1)
    toast.success(`Saved ${selected.name} as v${version.number}`, {
      description: "Mockup only: it's gone after a reload.",
    })
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <DefinitionList
        definitions={definitions}
        category={category}
        onCategoryChange={(value) => {
          // Shows the category's first job unless the open one is in it.
          const job =
            !value || selected.category === value
              ? selected
              : definitions.find((definition) => definition.category === value)
          setParams(
            {
              ...(value && { category: value }),
              ...(job && { script: job.id }),
            },
            { replace: true }
          )
          setComment("")
        }}
        selected={selected}
        edited={edited}
        onSelect={(definition) => {
          setParams(
            { ...(category && { category }), script: definition.id },
            { replace: true }
          )
          setComment("")
        }}
      />
      <Card className="min-w-0 gap-3 px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 items-start gap-3">
            <IconChip icon={page.icon} tone={page.tone} />
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="font-semibold">{selected.name}</h2>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <Badge variant="neutral-light" size="sm">
                  {selected.type}
                </Badge>
                <Badge variant="neutral-light" size="sm">
                  {versionLabel(selected)}
                </Badge>
                <Badge variant="primary-light" size="sm">
                  {languageNames[selected.language]}
                </Badge>
                <span>
                  v{current.number} · Runs on {plural(servers, "server")}
                </span>
              </div>
            </div>
          </div>
        </div>
        <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-3">
          <TabsList>
            <TabsTrigger value="script">Script</TabsTrigger>
            <TabsTrigger value="history">
              <HistoryIcon />
              History
            </TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
          <TabsContent value="script" className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                aria-label="What changed"
                placeholder="What changed?"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && save()}
                disabled={!isDirty}
                className="h-7 min-w-40 flex-1 text-xs"
              />
              <Button
                variant="outline"
                size="sm"
                disabled={!isDirty}
                onClick={() => setDraft(undefined)}
              >
                <UndoIcon />
                Discard
              </Button>
              <Button size="sm" disabled={!isDirty} onClick={save}>
                <SaveIcon />
                Save v{current.number + 1}
              </Button>
            </div>
            <div className="h-[calc(100dvh-22rem)] min-h-80 overflow-hidden rounded-md border">
              <CodeEditor
                path={`${selected.id}.${selected.language}`}
                language={selected.language}
                value={draft ?? current.script}
                onChange={(script) => setDraft(script)}
                onSave={save}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {isDirty
                ? "Unsaved changes. Ctrl+S saves."
                : `v${current.number}, saved by ${current.savedBy} ${formatTime(current.savedAt)}: ${current.comment}`}
            </p>
          </TabsContent>
          <TabsContent value="history" className="min-w-0">
            <HistoryTab
              // Fresh after a save, so it compares with the new previous one.
              key={`${selected.id}-${current.number}`}
              definition={selected}
              onRestore={(version) => {
                setDraft(version.script)
                setComment(`Restore v${version.number}`)
                setTab("script")
              }}
            />
          </TabsContent>
          <TabsContent value="settings">
            <SettingsTab definition={selected} />
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  )
}

export default function ScriptsPage({ platform }: { platform: Platform }) {
  return (
    <>
      <PageHeader section={platform} title="Scripts">
        <Button
          size="sm"
          onClick={() => toast("Adding scripts isn't in the mockup yet.")}
        >
          <PlusIcon />
          New script
        </Button>
      </PageHeader>
      {/* The key starts fresh when switching platforms. */}
      <ScriptList key={platform} platform={platform} />
    </>
  )
}
