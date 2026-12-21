import { useId, type FormEvent } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { NONE, type BusinessData, type InventoryItem } from "@/mocks/inventory"

// Only business data can be entered here; the rest comes from discovery.
export type BusinessDetails = BusinessData & { name: string }

function SelectField({
  name,
  label,
  options,
  defaultValue,
}: {
  name: string
  label: string
  options: string[]
  defaultValue: string
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select name={name} defaultValue={defaultValue}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export function ItemDialog({
  open,
  onOpenChange,
  item,
  noun,
  takenNames,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  // The item to edit; leave out to add one.
  item?: InventoryItem
  noun: string
  takenNames: string[]
  onSave: (details: BusinessDetails) => void
}) {
  const id = useId()
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (key: string) => String(form.get(key) ?? "").trim()
    onSave({
      name: item?.name ?? text("name"),
      environment: text("environment"),
      application: text("application"),
      owner: text("owner"),
      criticality: text("criticality"),
      costCenter: text("costCenter") || NONE,
      compliance: text("compliance"),
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {item ? `Edit ${item.name}` : `Add ${noun}`}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          {!item && (
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-name`}>Name</Label>
              <Input
                id={`${id}-name`}
                name="name"
                required
                pattern=".*\S.*"
                onChange={({ target }) =>
                  target.setCustomValidity(
                    takenNames.includes(target.value.trim())
                      ? `There's already an ${noun} with this name`
                      : ""
                  )
                }
              />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-application`}>Application</Label>
              <Input
                id={`${id}-application`}
                name="application"
                required
                defaultValue={item?.application}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-owner`}>Owner</Label>
              <Input
                id={`${id}-owner`}
                name="owner"
                required
                defaultValue={item?.owner}
              />
            </div>
            <SelectField
              name="environment"
              label="Environment"
              options={["Production", "UAT", "Development"]}
              defaultValue={item?.environment ?? "Production"}
            />
            <SelectField
              name="criticality"
              label="Criticality"
              options={["High", "Medium", "Low"]}
              defaultValue={item?.criticality ?? "Medium"}
            />
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-costCenter`}>Cost center</Label>
              <Input
                id={`${id}-costCenter`}
                name="costCenter"
                defaultValue={item?.costCenter === NONE ? "" : item?.costCenter}
              />
            </div>
            <SelectField
              name="compliance"
              label="Compliance scope"
              options={["None", "PCI DSS", "SOX"]}
              defaultValue={item?.compliance ?? "None"}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit">{item ? "Save" : "Add"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
