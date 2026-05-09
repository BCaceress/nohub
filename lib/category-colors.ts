export const DEFAULT_CATEGORY_COLOR = "#6366F1"

export const CATEGORY_PALETTE = [
  "#6366F1", "#8B5CF6", "#EC4899", "#EF4444", "#F97316",
  "#EAB308", "#22C55E", "#14B8A6", "#3B82F6", "#64748B",
] as const

export function categoryColor(cor: string | null | undefined): string {
  return cor && cor.length > 0 ? cor : DEFAULT_CATEGORY_COLOR
}

export function categoryColorBg(cor: string | null | undefined, alphaHex = "22"): string {
  return categoryColor(cor) + alphaHex
}
