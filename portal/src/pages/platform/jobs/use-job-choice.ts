import { useState } from "react"

import type { Platform } from "@/mocks/platforms"
import { defaultSchedule, type Server } from "@/mocks/job-assignments"
import {
  jobCategories,
  jobLibrary,
  supportsVersion,
  type JobCategory,
  type JobDefinition,
} from "@/mocks/job-library"

// Which library job to add, and when it runs. Only jobs that support at
// least one of the servers' versions are offered; it starts on one that
// isn't taken, such as a job the server doesn't run yet.
export function useJobChoice(
  platform: Platform,
  servers: Server[],
  taken: string[] = [],
  // A job being edited: its script and schedule, to start on.
  initial?: { definition: JobDefinition; schedule: string; name?: string }
) {
  const options = jobLibrary[platform].filter((definition) =>
    servers.some(({ version }) => supportsVersion(definition, version))
  )
  const categories = jobCategories.filter((category) =>
    options.some((definition) => definition.category === category)
  )
  const firstIn = (category?: JobCategory) => {
    const inCategory = options.filter(
      (definition) => definition.category === category
    )
    return inCategory.find(({ id }) => !taken.includes(id)) ?? inCategory[0]
  }
  const start =
    initial?.definition.category ??
    categories.find((category) =>
      options.some(
        (definition) =>
          definition.category === category && !taken.includes(definition.id)
      )
    ) ??
    categories[0]

  const [category, setCategory] = useState(start)
  const [definition, setDefinition] = useState<JobDefinition | undefined>(
    () => initial?.definition ?? firstIn(start)
  )
  const [schedule, setSchedule] = useState(
    () => initial?.schedule ?? (definition ? defaultSchedule(definition) : "")
  )

  // Typed in, or empty to follow the suggested name as the script and
  // schedule change.
  const [name, setName] = useState(initial?.name ?? "")
  const [nameEdited, setNameEdited] = useState(Boolean(initial?.name))

  function chooseJob(next?: JobDefinition) {
    setDefinition(next)
    setSchedule(next ? defaultSchedule(next) : "")
  }

  return {
    taken,
    options,
    categories,
    category,
    chooseCategory(next: JobCategory) {
      setCategory(next)
      chooseJob(firstIn(next))
    },
    definition,
    chooseJob,
    schedule,
    setSchedule,
    name: nameEdited ? name : "",
    nameEdited,
    setName(next: string) {
      setName(next)
      setNameEdited(true)
    },
  }
}

export type JobChoice = ReturnType<typeof useJobChoice>
