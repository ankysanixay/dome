import { Person } from "@/components/person"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { people, type DirectoryPerson } from "@/mocks/people"

// Picks someone from the directory, by their Entra object ID. With a name,
// the ID goes with the form.
export function PersonSelect({
  id,
  name,
  value,
  onValueChange,
  choices = people,
}: {
  id: string
  name?: string
  value: string
  onValueChange: (id: string) => void
  // Who can be picked, everyone by default.
  choices?: DirectoryPerson[]
}) {
  return (
    <Select
      name={name}
      items={choices.map((person) => ({
        value: person.id,
        label: person.name,
      }))}
      value={value}
      onValueChange={(next) => next && onValueChange(String(next))}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {choices.map((person) => (
          <SelectItem key={person.id} value={person.id}>
            <Person name={person.name} inline />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
