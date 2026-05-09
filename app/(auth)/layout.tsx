import { SessionProvider } from "next-auth/react"
import { auth } from "@/lib/auth"
import { AuthShell } from "@/components/layout/auth-shell"
import { TrialBanner } from "@/components/paywall/trial-banner"
import { Toaster } from "sonner"
import { QueryProvider } from "@/components/providers/query-provider"

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  return (
    <SessionProvider session={session}>
      <QueryProvider>
        <AuthShell trialBanner={<TrialBanner />}>{children}</AuthShell>
        <Toaster richColors position="top-center" closeButton expand={false} />
      </QueryProvider>
    </SessionProvider>
  )
}
