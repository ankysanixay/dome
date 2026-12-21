import { useLayoutEffect, useState } from "react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Person, PersonAvatar } from "@/components/person"
import { currentUser as user } from "@/mocks/people"

type Theme = "light" | "dark" | "system"

const STORAGE_KEY = "theme"

function getSavedTheme(): Theme {
  const saved = localStorage.getItem(STORAGE_KEY)
  return saved === "light" || saved === "dark" ? saved : "system"
}

// The user's avatar at the end of the top bar, with the theme choice.
export function ProfileMenu() {
  const [theme, setTheme] = useState(getSavedTheme)

  useLayoutEffect(() => {
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)")
    const apply = () => {
      const dark =
        theme === "dark" || (theme === "system" && systemDark.matches)
      document.documentElement.classList.toggle("dark", dark)
    }
    apply()
    systemDark.addEventListener("change", apply)
    return () => systemDark.removeEventListener("change", apply)
  }, [theme])

  const changeTheme = (value: Theme) => {
    localStorage.setItem(STORAGE_KEY, value)
    setTheme(value)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${user.name}: profile and theme`}
        className="relative flex rounded-full outline-none hover:ring-4 hover:ring-muted focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:after:absolute pointer-coarse:after:-inset-1.5"
      >
        <PersonAvatar name={user.name} size="default" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <Person
              name={user.name}
              detail={user.email}
              size="lg"
              className="text-sm"
            />
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Theme</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={theme} onValueChange={changeTheme}>
            <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system">
              Match the system
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
