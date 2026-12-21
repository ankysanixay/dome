import { useSyncExternalStore } from "react"

// Pages the user starred, by path, kept in this browser.
const STORAGE_KEY = "starred-pages"

const listeners = new Set<() => void>()
let cache: string[] | undefined

function read(): string[] {
  if (!cache) {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")
      cache = Array.isArray(saved) ? saved.map(String) : []
    } catch {
      cache = []
    }
  }
  return cache
}

export function toggleStarred(path: string) {
  const starred = read()
  cache = starred.includes(path)
    ? starred.filter((saved) => saved !== path)
    : [...starred, path]
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cache))
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useStarred(): string[] {
  return useSyncExternalStore(subscribe, read)
}
