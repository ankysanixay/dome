import { lazy } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { BrowserRouter, Route, Routes } from "react-router-dom"

import { AppLayout } from "@/components/layout/app-layout"
import { teamSection, navSections } from "@/lib/navigation"
import { AnnouncementsPage } from "@/pages/team/announcements"
import { ContactsPage } from "@/pages/team/contacts"
import { TeamDashboardPage } from "@/pages/team/dashboard"
import type { Platform } from "@/mocks/platforms"
import { NotFoundPage } from "@/pages/not-found"
import { PlaceholderPage } from "@/pages/placeholder"

// Loaded on demand to keep the calendar and data grid out of the main bundle.
const ScriptsPage = lazy(() => import("@/pages/platform/scripts"))
const InventoryPage = lazy(() => import("@/pages/platform/inventory"))
const DashboardPage = lazy(() => import("@/pages/platform/dashboard"))
const LicensingPage = lazy(() => import("@/pages/platform/licensing"))
const JobsPage = lazy(() => import("@/pages/platform/jobs"))
const JobRunPage = lazy(() => import("@/pages/platform/jobs/run-page"))
const AddJobPage = lazy(() => import("@/pages/platform/jobs/add-job-page"))
const ProfilePage = lazy(() => import("@/pages/team/profile"))
const NewAnnouncementPage = lazy(() => import("@/pages/team/new-announcement"))
const AnnouncementPage = lazy(() => import("@/pages/team/announcement-page"))
const ServerPage = lazy(() => import("@/pages/platform/inventory/server-page"))
const InstancePage = lazy(
  () => import("@/pages/platform/inventory/instance-page")
)
const AgPage = lazy(() => import("@/pages/platform/inventory/ag-page"))
const DatabasePage = lazy(
  () => import("@/pages/platform/inventory/database-page")
)
const OnCallPage = lazy(() => import("@/pages/team/on-call"))
const PtoPage = lazy(() => import("@/pages/team/pto"))
const ChangeCalendarPage = lazy(() => import("@/pages/team/change-calendar"))
const PlatformActivityPage = lazy(() => import("@/pages/platform/activity"))
const TeamActivityPage = lazy(() => import("@/pages/admin/activity"))

// Platform pages that are built. Only onboarded platforms (SQL Server for
// now) get them; the rest show a placeholder until we get to them.
const platformPages: Record<string, typeof InventoryPage | undefined> = {
  Dashboard: DashboardPage,
  Inventory: InventoryPage,
  Jobs: JobsPage,
  Licensing: LicensingPage,
  Activity: PlatformActivityPage,
  Scripts: ScriptsPage,
}

// Pages for one object, under Inventory: a server, a SQL instance, an
// availability group and a database.
const objectPages = [
  ["inventory/servers/:name", ServerPage],
  ["inventory/instances/:instance", InstancePage],
  ["inventory/ags/:name", AgPage],
  ["inventory/databases/:instance/:database", DatabasePage],
  ["jobs/runs/:instance/:task", JobRunPage],
  ["jobs/add", AddJobPage],
] as const

// Admin pages that are built; the rest show a placeholder.
const adminPages: Record<string, typeof TeamActivityPage | undefined> = {
  Activity: TeamActivityPage,
}

const queryClient = new QueryClient()

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<TeamDashboardPage />} />
            <Route path="/announcements" element={<AnnouncementsPage />} />
            <Route
              path="/announcements/new"
              element={<NewAnnouncementPage />}
            />
            <Route path="/announcements/:id" element={<AnnouncementPage />} />
            <Route path="/on-call" element={<OnCallPage />} />
            <Route path="/change-calendar" element={<ChangeCalendarPage />} />
            <Route path="/pto-calendar" element={<PtoPage />} />
            <Route path="/contacts" element={<ContactsPage />} />
            <Route path="/people/:id" element={<ProfilePage />} />
            {navSections
              .filter((section) => section !== teamSection)
              .flatMap((section) =>
                section.pages.map((page) => {
                  const AdminPage =
                    section.title === "Admin"
                      ? adminPages[page.title]
                      : undefined
                  const PlatformPage =
                    section.onboarded && section.title !== "Admin"
                      ? platformPages[page.title]
                      : undefined
                  return (
                    <Route
                      key={page.path}
                      path={page.path}
                      element={
                        AdminPage ? (
                          <AdminPage />
                        ) : PlatformPage ? (
                          <PlatformPage platform={section.title as Platform} />
                        ) : (
                          <PlaceholderPage section={section} page={page} />
                        )
                      }
                    />
                  )
                })
              )}
            {navSections
              .filter((section) => section.onboarded && section.color)
              .flatMap((section) =>
                objectPages.map(([path, ObjectPage]) => (
                  <Route
                    key={`${section.path}/${path}`}
                    path={`${section.path}/${path}`}
                    element={
                      <ObjectPage platform={section.title as Platform} />
                    }
                  />
                ))
              )}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
