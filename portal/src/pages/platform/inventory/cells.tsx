import { EllipsisIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { InventoryItem } from "@/mocks/inventory"

export type RowActions = {
  onEdit: (item: InventoryItem) => void
  onToggleInactive: (item: InventoryItem) => void
}

async function copyName(name: string) {
  try {
    await navigator.clipboard.writeText(name)
    toast.success(`Copied ${name}`)
  } catch {
    // Browsers only allow copying over HTTPS or on localhost.
    toast.error("Your browser blocked copying")
  }
}

export function ActionsCell({
  item,
  onEdit,
  onToggleInactive,
}: RowActions & { item: InventoryItem }) {
  return (
    // Keeps clicks on the menu from opening the row's page.
    <div onClick={(event) => event.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${item.name}`}
            />
          }
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onClick={() => onEdit(item)}>Edit</DropdownMenuItem>
          <DropdownMenuItem onClick={() => copyName(item.name)}>
            Copy name
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {item.status === "Inactive" ? (
            <DropdownMenuItem onClick={() => onToggleInactive(item)}>
              Mark active
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onToggleInactive(item)}
            >
              Mark inactive
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
