import { Suspense } from "react"
import { Outlet } from "react-router-dom"
import { Toaster } from "sonner"

import { AppHeader } from "@/components/layout/app-header"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { Spinner } from "@/components/ui/spinner"
import { TooltipProvider } from "@/components/ui/tooltip"

// SidebarProvider writes this cookie but leaves reading it to the app.
const sidebarDefaultOpen = !document.cookie.includes("sidebar_state=false")

// A full-width bar across the top, with the sidebar and page below it.
export function AppLayout() {
  return (
    <TooltipProvider>
      <div className="[--header-height:--spacing(14)]">
        <SidebarProvider
          defaultOpen={sidebarDefaultOpen}
          className="flex flex-col"
        >
          <AppHeader />
          <div className="flex flex-1">
            <AppSidebar />
            <SidebarInset className="min-w-0">
              {/* Centered and capped, so wide screens don't stretch lines and grids. */}
              <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:px-10 md:py-8">
                <Suspense
                  fallback={
                    <Spinner className="m-auto size-6 text-muted-foreground" />
                  }
                >
                  <Outlet />
                </Suspense>
              </div>
            </SidebarInset>
          </div>
        </SidebarProvider>
      </div>
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: "var(--popover)",
            color: "var(--popover-foreground)",
            borderColor: "var(--border)",
          },
        }}
      />
    </TooltipProvider>
  )
}
