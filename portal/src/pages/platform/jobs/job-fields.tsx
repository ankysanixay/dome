import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { Server } from "@/mocks/job-assignments"
import {
  supportsVersion,
  versionLabel,
  type JobCategory,
  type JobDefinition,
} from "@/mocks/job-library"
import { SchedulePicker } from "@/pages/platform/jobs/schedule-picker"
import type { JobChoice } from "@/pages/platform/jobs/use-job-choice"

export function JobFields({
  choice,
  servers,
  idPrefix,
}: {
  choice: JobChoice
  servers: Server[]
  // Keeps the labels' ids unique on the page.
  idPrefix: string
}) {
  const { options, categories, category, definition, schedule } = choice
  const inCategory = options.filter((option) => option.category === category)
  // How many of the servers a job can run on, when there's more than one.
  const fitLabel = (option: JobDefinition) => {
    if (servers.length === 1) {
      return choice.taken.includes(option.id)
        ? `${versionLabel(option)} · On this server`
        : versionLabel(option)
    }
    const fits = servers.filter(({ version }) =>
      supportsVersion(option, version)
    ).length
    return `${versionLabel(option)} · fits ${fits} of ${servers.length}`
  }

  return (
    <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-category`}>Category</Label>
        <Select
          items={categories.map((value) => ({ value, label: value }))}
          value={category}
          onValueChange={(value) => choice.chooseCategory(value as JobCategory)}
        >
          <SelectTrigger id={`${idPrefix}-category`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {categories.map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <Label htmlFor={`${idPrefix}-job`}>Job</Label>
        <Select
          items={inCategory.map(({ id, name }) => ({ value: id, label: name }))}
          value={definition?.id ?? null}
          onValueChange={(id) =>
            choice.chooseJob(inCategory.find((option) => option.id === id))
          }
        >
          <SelectTrigger id={`${idPrefix}-job`} className="w-full min-w-0">
            <SelectValue placeholder="Choose a job" />
          </SelectTrigger>
          <SelectContent>
            {inCategory.map((option) => (
              <SelectItem key={option.id} value={option.id}>
                <span className="flex flex-col">
                  {option.name}
                  <span className="text-xs text-muted-foreground">
                    {option.type} · {fitLabel(option)}
                  </span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <span className="text-sm font-medium">Schedule</span>
        <SchedulePicker
          id={`${idPrefix}-schedule`}
          value={schedule}
          onChange={choice.setSchedule}
        />
      </div>
    </div>
  )
}
