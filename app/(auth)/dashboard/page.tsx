import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { hasAccess } from "@/lib/subscription"
import { DashboardContent } from "./dashboard-content"

export default async function DashboardPage() {
  const session = await auth()

  if (!session) redirect("/login")
  if (!hasAccess(session.tenant)) redirect("/settings/billing")

  return <DashboardContent />
}
