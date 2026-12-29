import type { Crumb } from "@/components/page-header"
import { navPage } from "@/lib/navigation"
import type { SqlInstance } from "@/mocks/estate"
import type { Platform } from "@/mocks/platforms"

// Inventory, which lists the servers, is the root of every server, instance
// and database page's trail.
export const inventoryCrumb = (platform: Platform): Crumb => ({
  label: "Inventory",
  to: navPage(platform, "Inventory").path,
})

export const instanceKind = (instance: SqlInstance) =>
  instance.isDefault ? "Default instance" : "Named instance"
