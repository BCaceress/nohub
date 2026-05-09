export const tokens = {
  light: {
    colors: {
      background: "#FFFFFF",
      foreground: "#0F172A",

      card: "#FFFFFF",
      cardForeground: "#0F172A",

      popover: "#FFFFFF",
      popoverForeground: "#0F172A",

      primary: "#106EBE",
      primaryForeground: "#FFFFFF",

      secondary: "#E2E8F0",
      secondaryForeground: "#0F172A",

      muted: "#E2E8F0",
      mutedForeground: "#475569",

      accent: "#FF6B00",
      accentForeground: "#FFFFFF",

      destructive: "#EF4444",
      destructiveForeground: "#FFFFFF",

      border: "#E2E8F0",
      input: "#E2E8F0",
      ring: "#106EBE",

      success: "#22C55E",
      successForeground: "#FFFFFF",

      warning: "#EAB308",
      warningForeground: "#0F172A",

      chart1: "#106EBE",
      chart2: "#0FFCBE",
      chart3: "#22C55E",
      chart4: "#A855F7",
      chart5: "#EAB308",
    },
    sidebar: {
      background: "#F8FAFC",
      foreground: "#0F172A",
      primary: "#106EBE",
      primaryForeground: "#FFFFFF",
      accent: "#EFF6FF",
      accentForeground: "#0F172A",
      border: "#E2E8F0",
      ring: "#106EBE",
    },
  },

  dark: {
    colors: {
      background: "#0A0F1A",
      foreground: "#F8FAFC",

      card: "#111827",
      cardForeground: "#F8FAFC",

      popover: "#111827",
      popoverForeground: "#F8FAFC",

      primary: "#106EBE",
      primaryForeground: "#FFFFFF",

      secondary: "#1E293B",
      secondaryForeground: "#F8FAFC",

      muted: "#1E293B",
      mutedForeground: "#94A3B8",

      accent: "#FF6B00",
      accentForeground: "#FFFFFF",

      destructive: "#EF4444",
      destructiveForeground: "#FFFFFF",

      border: "#1E293B",
      input: "#1E293B",
      ring: "#106EBE",

      success: "#22C55E",
      successForeground: "#FFFFFF",

      warning: "#EAB308",
      warningForeground: "#0F172A",

      chart1: "#106EBE",
      chart2: "#0FFCBE",
      chart3: "#22C55E",
      chart4: "#A855F7",
      chart5: "#EAB308",
    },
    sidebar: {
      background: "#07090F",
      foreground: "#F8FAFC",
      primary: "#106EBE",
      primaryForeground: "#FFFFFF",
      accent: "#1E293B",
      accentForeground: "#F8FAFC",
      border: "#1E293B",
      ring: "#106EBE",
    },
  },

  radius: {
    sm: "0.375rem",
    md: "0.5rem",
    lg: "0.75rem",
    xl: "1rem",
  },

  spacing: {
    xs: "0.25rem",
    sm: "0.5rem",
    md: "1rem",
    lg: "1.5rem",
    xl: "2rem",
    "2xl": "3rem",
    "3xl": "4rem",
  },

  touch: {
    minTarget: "2.75rem",
  },

  typography: {
    fontSans: "Plus Jakarta Sans, system-ui, sans-serif",
    fontMono: "JetBrains Mono, monospace",
    xs: "0.75rem",
    sm: "0.875rem",
    base: "1rem",
    lg: "1.125rem",
    xl: "1.25rem",
    "2xl": "1.5rem",
    "3xl": "1.875rem",
    "4xl": "2.25rem",
    "5xl": "3rem",
  },
} as const

export type DesignTokens = typeof tokens
