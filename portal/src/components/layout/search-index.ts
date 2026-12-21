import { FileCodeIcon, ServerIcon, type LucideIcon } from "lucide-react"

import { navSections, scriptLink, serverPath } from "@/lib/navigation"
import type { Platform } from "@/mocks/platforms"
import { inventory } from "@/mocks/inventory"
import { jobLibrary } from "@/mocks/job-library"

export type SearchResult = {
  kind: "Pages" | "Servers" | "Scripts"
  title: string
  detail: string
  path: string
  icon: LucideIcon
}

// Everything the top bar's search can find: every page, and the servers and
// scripts of the platforms DOME collects from. Loaded on first use, since
// the sample data is large.
export function buildSearchIndex(): SearchResult[] {
  const results: SearchResult[] = []
  for (const section of navSections) {
    for (const page of section.pages)
      results.push({
        kind: "Pages",
        title: page.title,
        detail: section.title,
        path: page.path,
        icon: page.icon,
      })
  }
  for (const section of navSections) {
    if (!section.onboarded || !section.color) continue
    const platform = section.title as Platform
    for (const server of inventory[platform] ?? [])
      results.push({
        kind: "Servers",
        title: server.name,
        detail: `${server.environment} · ${server.application}`,
        path: serverPath(platform, server.name),
        icon: ServerIcon,
      })
    for (const script of jobLibrary[platform] ?? [])
      results.push({
        kind: "Scripts",
        title: script.name,
        detail: `${platform} · ${script.category}`,
        path: scriptLink(platform, script.id),
        icon: FileCodeIcon,
      })
  }
  return results
}
