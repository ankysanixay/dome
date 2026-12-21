// Colors for icons and accents. The chart colors tell areas apart; the
// status colors are kept for meaning (fine, needs a look, broken).
export type Tone =
  | "indigo"
  | "teal"
  | "amber"
  | "rose"
  | "sky"
  | "success"
  | "warning"
  | "destructive"
  | "muted"

export const toneChip: Record<Tone, string> = {
  indigo: "bg-chart-1/12 text-chart-1",
  teal: "bg-chart-2/12 text-chart-2",
  amber: "bg-chart-3/15 text-chart-3",
  rose: "bg-chart-4/12 text-chart-4",
  sky: "bg-chart-5/12 text-chart-5",
  success: "bg-success/12 text-success",
  warning: "bg-warning/15 text-warning-foreground",
  destructive: "bg-destructive/10 text-destructive",
  muted: "bg-muted text-muted-foreground",
}

export const toneFill: Record<Tone, string> = {
  indigo: "bg-chart-1",
  teal: "bg-chart-2",
  amber: "bg-chart-3",
  rose: "bg-chart-4",
  sky: "bg-chart-5",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  muted: "bg-muted-foreground",
}
