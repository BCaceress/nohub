"use client"

import { useTheme } from "next-themes"
import { Sun, Moon } from "lucide-react"
import { cn } from "@/lib/utils"

interface ThemeToggleProps {
  className?: string
  variant?: "icon" | "full"
}

export function ThemeToggle({ className, variant = "icon" }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme()

  const isDark = theme === "dark"

  function toggle() {
    setTheme(isDark ? "light" : "dark")
  }

  if (variant === "full") {
    return (
      <button
        onClick={toggle}
        className={cn(
          "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all w-full",
          "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent",
          className,
        )}
        aria-label="Alternar tema"
      >
        {isDark ? (
          <Sun className="w-4 h-4 shrink-0 text-warning" />
        ) : (
          <Moon className="w-4 h-4 shrink-0 text-primary" />
        )}
        <span>{isDark ? "Modo Claro" : "Modo Escuro"}</span>
      </button>
    )
  }

  return (
    <button
      onClick={toggle}
      className={cn(
        "flex items-center justify-center w-8 h-8 rounded-lg transition-all",
        "text-muted-foreground hover:text-foreground hover:bg-muted",
        className,
      )}
      aria-label="Alternar tema"
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-warning" />
      ) : (
        <Moon className="w-4 h-4 text-primary" />
      )}
    </button>
  )
}
