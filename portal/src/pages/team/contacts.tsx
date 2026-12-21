import { useMemo, useState } from "react"
import { Link } from "react-router-dom"

import { ContactLink } from "@/components/contact-link"
import { PageHeader } from "@/components/page-header"
import { SimpleTable } from "@/components/simple-table"
import { SummaryCard } from "@/components/summary-card"
import { Input } from "@/components/ui/input"
import { Person } from "@/components/person"
import { navPage, personPath } from "@/lib/navigation"
import { people } from "@/mocks/people"

const page = navPage("Team", "Contacts")

export function ContactsPage() {
  const [search, setSearch] = useState("")
  const term = search.trim().toLowerCase()
  const matches = useMemo(
    () =>
      people.filter(({ name, title, department }) =>
        `${name} ${title} ${department}`.toLowerCase().includes(term)
      ),
    [term]
  )

  return (
    <>
      <PageHeader section="Team" title="Contacts">
        <Input
          type="search"
          aria-label="Search contacts"
          placeholder="Search name, title or department"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full sm:w-64"
        />
      </PageHeader>
      <SummaryCard
        title="People"
        icon={page.icon}
        tone={page.tone}
        aside={`${matches.length} of ${people.length}`}
      >
        <SimpleTable
          rows={matches}
          rowKey={({ email }) => email}
          empty="No contacts match your search"
          columns={[
            {
              header: "Name",
              cell: ({ id, name }) => (
                <Link
                  to={personPath(id)}
                  className="inline-flex max-w-full rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring hover:[&_[data-slot=person-name]]:underline"
                >
                  <Person name={name} />
                </Link>
              ),
            },
            { header: "Department", cell: ({ department }) => department },
            {
              header: "Phone",
              cell: ({ phone }) => <ContactLink type="tel" value={phone} />,
            },
            {
              header: "Email",
              cell: ({ email }) => <ContactLink type="mailto" value={email} />,
            },
          ]}
        />
      </SummaryCard>
    </>
  )
}
