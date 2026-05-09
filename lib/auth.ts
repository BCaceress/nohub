import NextAuth from "next-auth"
import { PrismaAdapter } from "@auth/prisma-adapter"
import Google from "next-auth/providers/google"
import Resend from "next-auth/providers/resend"
import { db } from "@/lib/db"
import { Plan } from "@prisma/client"

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID!,
      clientSecret: process.env.AUTH_GOOGLE_SECRET!,
    }),
    Resend({
      apiKey: process.env.AUTH_RESEND_KEY!,
      from: "NoHub <onboarding@resend.dev>",
    }),
  ],
  pages: {
    signIn: "/login",
    error: "/login",
  },
  events: {
    async createUser({ user }) {
      // Ao criar usuário, criar Tenant padrão com TRIAL
      const tenant = await db.tenant.create({
        data: {
          nome: user.name || user.email!.split("@")[0],
          email: user.email!,
          plan: Plan.TRIAL,
          trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 dias
        },
      })

      await db.tenantUser.create({
        data: {
          tenantId: tenant.id,
          userId: user.id!,
          role: "OWNER",
        },
      })
    },
  },
  callbacks: {
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id

        // Buscar tenant ativo do usuário
        const tenantUser = await db.tenantUser.findFirst({
          where: { userId: user.id },
          include: {
            tenant: {
              include: { modules: true },
            },
          },
          orderBy: { createdAt: "asc" },
        })

        if (tenantUser) {
          session.tenant = {
            id: tenantUser.tenant.id,
            nome: tenantUser.tenant.nome,
            plan: tenantUser.tenant.plan,
            trialEndsAt: tenantUser.tenant.trialEndsAt,
            stripeCurrentPeriodEnd: tenantUser.tenant.stripeCurrentPeriodEnd,
            lifetimeAccess: tenantUser.tenant.lifetimeAccess,
            modules: tenantUser.tenant.modules
              .filter((m) => m.ativo)
              .map((m) => m.module),
          }
          session.role = tenantUser.role
        }
      }
      return session
    },
  },
})
