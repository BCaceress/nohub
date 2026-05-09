export function tokenKeyToCssVar(key: string): string {
  return (
    "--" +
    key
      .replace(/([A-Z])/g, "-$1")
      .toLowerCase()
      .replace(/^-/, "")
  )
}

export function sidebarKeyToCssVar(key: string): string {
  return "--sidebar-" + key.replace(/([A-Z])/g, "-$1").toLowerCase()
}
