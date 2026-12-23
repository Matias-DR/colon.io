import * as React from "react"
import { cn } from "cn"

// shadcn/ui Radix Sidebar, fixed (collapsible="none") variant only.
// The game folds its sections independently; no drawer or toggle state.
function Sidebar({ side = "left", className, ...props }) {
  return (
    <aside
      data-slot="sidebar"
      data-side={side}
      className={cn("flex h-full w-(--sidebar-width) flex-col bg-sidebar text-sidebar-foreground", className)}
      {...props}
    />
  )
}

function SidebarHeader({ className, ...props }) {
  return (
    <div data-slot="sidebar-header" data-sidebar="header"
      className={cn("cn-sidebar-header flex flex-col", className)} {...props} />
  )
}

function SidebarContent({ className, ...props }) {
  return (
    <div data-slot="sidebar-content" data-sidebar="content"
      className={cn("cn-sidebar-content flex min-h-0 flex-1 flex-col overflow-auto", className)} {...props} />
  )
}

export { Sidebar, SidebarHeader, SidebarContent }
