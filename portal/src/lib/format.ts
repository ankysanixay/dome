// "1 server", "3 servers". Pass the plural for irregular nouns.
export const plural = (count: number, noun: string, nouns = `${noun}s`) =>
  `${count} ${count === 1 ? noun : nouns}`

// "1h 5m", or a dash for none.
export function formatMinutes(minutes: number) {
  if (!minutes) return "—"
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`
}

// "512 MB", "40 GB", or a dash for none.
export function formatSize(gb?: number) {
  // Snowflake clones share storage with the original.
  if (!gb) return "—"
  return gb < 1 ? `${Math.round(gb * 1000)} MB` : `${Math.round(gb)} GB`
}
