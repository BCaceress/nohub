"use client"

import { useState, useEffect } from "react"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { AppHeader } from "@/components/layout/app-header"
import { cn } from "@/lib/utils"

interface AuthShellProps {
  children: React.ReactNode
  trialBanner: React.ReactNode
}

const COLLAPSED_KEY = "nohub_sidebar_collapsed"

export function AuthShell({ children, trialBanner }: AuthShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem(COLLAPSED_KEY)
    if (saved === "true") setIsCollapsed(true)
  }, [])

  function toggleCollapse() {
    setIsCollapsed((v) => {
      localStorage.setItem(COLLAPSED_KEY, String(!v))
      return !v
    })
  }

  function openMobile() {
    setIsMobileOpen(true)
  }

  function closeMobile() {
    setIsMobileOpen(false)
  }

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Mobile overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={closeMobile}
        />
      )}

      {/* Sidebar */}
      <AppSidebar
        isCollapsed={isCollapsed}
        isMobileOpen={isMobileOpen}
        onToggleCollapse={toggleCollapse}
        onCloseMobile={closeMobile}
      />

      {/* Main content */}
      <div className="flex flex-col flex-1 overflow-hidden min-w-0">
        <AppHeader onMenuClick={openMobile} />
        {trialBanner}
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  )
}
