// The people directory. Real data will come from Entra ID through Microsoft Graph,
// which has each user's displayName, jobTitle, department, mail, businessPhones
// and profile photo. Plain SSO sign-in carries only the name and email.
//
// Portraits in public/avatars: Notionists by Zoish via DiceBear, CC0 1.0. Taylor
// Kim, Robin Patel and the Service desk have none on purpose, to show the
// initials that stand in when someone has no photo.
export type DirectoryPerson = {
  // The Entra ID object ID: it never changes and is never reused, unlike a
  // name or an email, so DOME keys people by it.
  id: string
  name: string
  title: string
  department: string
  phone: string
  email: string
  photo?: string
}

const photo = (name: string) =>
  `${import.meta.env.BASE_URL}avatars/${name.toLowerCase().replaceAll(" ", "-")}.svg`

export const people: DirectoryPerson[] = [
  {
    id: "aea1a53b-b74c-5a69-b791-379077ee848b",
    name: "Jordan Lee",
    title: "DBA team lead",
    department: "Database",
    phone: "555-0101",
    hasPhoto: true,
  },
  {
    id: "dab86281-3143-509b-9df4-695ed7942757",
    name: "Alex Morgan",
    title: "Senior DBA",
    department: "Database",
    phone: "555-0102",
    hasPhoto: true,
  },
  {
    id: "8e670f15-8377-5fda-a4bc-56124b8ac916",
    name: "Priya Shah",
    title: "Senior DBA",
    department: "Database",
    phone: "555-0103",
    hasPhoto: true,
  },
  {
    id: "43bebed1-13c8-571a-9680-c6625b1a54ee",
    name: "Sam Rivera",
    title: "DBA",
    department: "Database",
    phone: "555-0104",
    hasPhoto: true,
  },
  {
    id: "9c96ae8c-f056-5886-bb46-d372f6ffaf8b",
    name: "Chris Nolan",
    title: "DBA",
    department: "Database",
    phone: "555-0105",
    hasPhoto: true,
  },
  {
    id: "4867889c-00fb-5067-9cb4-3faec1f00950",
    name: "Taylor Kim",
    title: "DBA",
    department: "Database",
    phone: "555-0106",
    hasPhoto: false,
  },
  {
    id: "f6ca88e3-3349-5e82-983e-6e5b13f6b571",
    name: "Service desk",
    title: "Incidents and requests",
    department: "IT support",
    phone: "555-0110",
    hasPhoto: false,
  },
  {
    id: "144e5283-9b55-5327-bd21-045ee51cf596",
    name: "Robin Patel",
    title: "Storage engineer",
    department: "Infrastructure",
    phone: "555-0121",
    hasPhoto: false,
  },
  {
    id: "1bd18887-018c-50d0-b06c-d475d70d99c7",
    name: "Casey Brooks",
    title: "License manager",
    department: "Licensing",
    phone: "555-0132",
    hasPhoto: true,
  },
].map(({ hasPhoto, ...person }) => ({
  ...person,
  email: `${person.name.toLowerCase().replace(" ", ".")}@example.com`,
  photo: hasPhoto ? photo(person.name) : undefined,
}))

const byName = new Map(people.map((person) => [person.name, person]))
const byId = new Map(people.map((person) => [person.id, person]))

export const findPerson = (name: string) => byName.get(name)
export const findPersonById = (id: string) => byId.get(id)

// A person's ID from their name, for writing sample data by name.
export function idOf(name: string) {
  const person = byName.get(name)
  if (!person) throw new Error(`No sample person called ${name}`)
  return person.id
}

// The name to show for an ID. Anything that isn't a person, such as DOME
// itself in the activity log, shows as it is.
export const personName = (id: string) => byId.get(id)?.name ?? id

// The DBA team: who's on call, and who announcements go to.
export const teamMembers = people.filter(
  ({ department }) => department === "Database"
)

// Until DOME has sign-in, the first sample contact stands in for the user.
export const currentUser = people[0]
