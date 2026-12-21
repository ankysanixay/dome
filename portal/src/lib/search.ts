import { abbreviate } from "@/lib/abbreviate"

// Every word has to appear somewhere in the item's text or numbers, in full
// or abbreviated.
export function matchesSearch(item: object, search: string) {
  const text = Object.values(item)
    .filter((value) => typeof value === "string" || typeof value === "number")
    .flatMap((value) => [value, abbreviate(String(value))])
    .join(" ")
    .toLowerCase()
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word))
}
