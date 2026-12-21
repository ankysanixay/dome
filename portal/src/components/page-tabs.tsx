import type { ReactNode } from "react"
import { useSearchParams } from "react-router-dom"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export type PageTab = {
  value: string
  label: string
  // Before the label, such as a status dot for a tab with a problem.
  marker?: ReactNode
  content: ReactNode
}

// Underlined tabs for a page, with the selected one in the address as
// ?tab=, so a link can open a page on the right tab.
export function PageTabs({ tabs }: { tabs: PageTab[] }) {
  const [params, setParams] = useSearchParams()
  const [first] = tabs
  const current =
    tabs.find(({ value }) => value === params.get("tab"))?.value ?? first.value
  return (
    <Tabs
      value={current}
      onValueChange={(value) =>
        setParams(value === first.value ? {} : { tab: String(value) }, {
          replace: true,
        })
      }
      className="gap-4"
    >
      {/* Scrolls sideways on a phone rather than squeezing the labels. */}
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <TabsList>
          {tabs.map(({ value, label, marker }) => (
            <TabsTrigger key={value} value={value}>
              {marker}
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {tabs.map(({ value, content }) => (
        <TabsContent key={value} value={value} className="flex flex-col gap-4">
          {content}
        </TabsContent>
      ))}
    </Tabs>
  )
}
