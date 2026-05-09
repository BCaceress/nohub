import { Resend } from "resend"

const resend = new Resend(process.env.RESEND_API_KEY)

const FROM = "NoHub <noreply@nohub.com.br>"

export async function sendWelcomeEmail({
  to,
  name,
}: {
  to: string
  name: string
}) {
  return resend.emails.send({
    from: FROM,
    to,
    subject: "Bem-vindo ao NoHub! 🚀",
    html: `
      <h2>Olá, ${name}!</h2>
      <p>Seu trial de 14 dias começou. Explore todas as funcionalidades do NoHub sem limitações.</p>
      <p>Precisa de ajuda? Responda este email.</p>
      <br/>
      <p>Equipe NoHub</p>
    `,
  })
}

export async function sendTrialEndingEmail({
  to,
  name,
  daysLeft,
}: {
  to: string
  name: string
  daysLeft: number
}) {
  return resend.emails.send({
    from: FROM,
    to,
    subject: `Seu trial NoHub termina em ${daysLeft} dias`,
    html: `
      <h2>Olá, ${name}!</h2>
      <p>Seu período de trial termina em <strong>${daysLeft} dias</strong>.</p>
      <p>Para continuar usando o NoHub, escolha um plano:</p>
      <a href="${process.env.NEXT_PUBLIC_APP_URL}/settings/billing">Ver planos</a>
      <br/>
      <p>Equipe NoHub</p>
    `,
  })
}

export async function sendSubscriptionConfirmedEmail({
  to,
  name,
  plan,
}: {
  to: string
  name: string
  plan: string
}) {
  return resend.emails.send({
    from: FROM,
    to,
    subject: "Assinatura confirmada — NoHub",
    html: `
      <h2>Olá, ${name}!</h2>
      <p>Sua assinatura do plano <strong>${plan}</strong> foi confirmada.</p>
      <p>Obrigado por assinar o NoHub!</p>
      <br/>
      <p>Equipe NoHub</p>
    `,
  })
}
