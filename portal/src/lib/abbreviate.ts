const abbreviations: Record<string, string> = {
  // Environments
  Production: "PRD",
  Development: "DEV",
  // Editions
  Enterprise: "ENT",
  Standard: "STD",
  "Standard 2": "STD2",
  Developer: "DEV",
  Advanced: "ADV",
  "Business Critical": "BC",
  Community: "COM",
  "Amazon RDS": "RDS",
  "Amazon Aurora": "AUR",
  // Everything else
  Medium: "Med",
  "On-premises": "On-prem",
}

// Short forms for the grid. Filters, forms and tooltips keep the full names.
export function abbreviate(value: string) {
  return (
    abbreviations[value] ??
    value.replace("Windows Server", "Win").replace("Oracle Linux", "OL")
  )
}
