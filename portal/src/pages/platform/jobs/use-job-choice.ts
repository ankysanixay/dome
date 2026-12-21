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
  taken: string[] = []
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
    categories.find((category) =>
      options.some(
        (definition) =>
          definition.category === category && !taken.includes(definition.id)
      )
    ) ?? categories[0]

  const [category, setCategory] = useState(start)
  const [definition, setDefinition] = useState<JobDefinition | undefined>(() =>
    firstIn(start)
  )
  const [schedule, setSchedule] = useState(() =>
    definition ? defaultSchedule(definition) : ""
  )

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
  }
}

export type JobChoice = ReturnType<typeof useJobChoice>
