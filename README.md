# NoHub

> Hub inteligente para quem opera mercados autônomos.

Estoque, financeiro, NF-e, iFood e Mercado Livre centralizados em um só lugar — com IA que antecipa o que sua operação precisa.

---

## Stack

| Tecnologia | Função |
|---|---|
| Next.js 15 (App Router) | Framework full-stack |
| TypeScript strict | Tipagem |
| Tailwind CSS 4 | Estilização |
| Prisma 6 | ORM + migrations |
| PostgreSQL (Neon) | Banco de dados |
| Auth.js v5 | Autenticação |
| Stripe | Pagamentos |
| TanStack Query | Data fetching |
| Zod | Validação |
| shadcn/ui | Componentes |
| Resend | Emails transacionais |
| Sonner | Toasts |

---

## Setup

### 1. Pré-requisitos

```bash
node --version   # v18+
npm --version    # v9+
```

### 2. Contas necessárias

- [GitHub](https://github.com) — repositório
- [Vercel](https://vercel.com) — hosting
- [Neon](https://neon.tech) — PostgreSQL
- [Google Cloud Console](https://console.cloud.google.com) — OAuth
- [Resend](https://resend.com) — emails
- [Stripe](https://stripe.com) — pagamentos
- [Focus NF-e](https://focusnfe.com.br) — emissão fiscal (opcional)

### 3. Instalar dependências

```bash
npm install
```

### 4. Configurar variáveis de ambiente

```bash
cp .env.example .env.local
# Preencher todas as variáveis
```

### 5. Configurar banco de dados

```bash
npm run db:push      # Criar tabelas
npm run db:studio    # Visualizar dados (opcional)
```

### 6. Gerar design tokens

```bash
npm run tokens
```

### 7. Rodar em desenvolvimento

```bash
npm run dev
```

Acesse: http://localhost:3000

---

## Estrutura de pastas

```
nohub/
├── app/
│   ├── (public)/          # Landing, pricing, login
│   ├── (auth)/            # Dashboard, settings, módulos
│   └── api/               # API routes
├── components/
│   ├── layout/            # Sidebar, header
│   ├── paywall/           # PaywallGate, TrialBanner
│   └── modules/           # Componentes por módulo
├── lib/
│   ├── auth.ts            # Auth.js config
│   ├── db.ts              # Prisma client
│   ├── stripe.ts          # Stripe helpers
│   ├── subscription.ts    # Lógica de planos
│   ├── email.ts           # Resend helpers
│   ├── validations.ts     # Zod schemas
│   └── utils.ts           # Helpers gerais
├── hooks/
│   └── use-tenant.ts      # Hook do tenant atual
├── types/
│   └── index.ts           # Types globais
├── design-system/
│   ├── tokens.ts          # Source of truth design tokens
│   ├── utils.ts           # Token helpers
│   └── generate-css.ts    # CSS generator
├── prisma/
│   └── schema.prisma      # Schema completo
├── middleware.ts           # Proteção de rotas
├── CLAUDE.md              # Contexto para AI
└── .env.example           # Variáveis de ambiente
```

---

## Planos

| Plano | Mercados | Módulos | Preço |
|---|---|---|---|
| Trial | 2 (14 dias) | Todos | Grátis |
| Starter | 1 | Core | R$ 99/mês |
| Pro | 5 | Core + iFood + ML + NF-e | R$ 199/mês |
| Multi | Ilimitado | Todos | R$ 399/mês |

---

## Módulos

- **Core** — Mercado autônomo, estoque, financeiro básico
- **iFood** — Pedidos, cardápio, sync de estoque
- **Mercado Livre** — Anúncios, pedidos, reputação
- **Fiscal** — NF-e, NFC-e, relatórios fiscais
- **Compras** — Fornecedores, ordens de compra, reposição

---

## Comandos úteis

```bash
npm run dev              # Desenvolvimento
npm run build            # Build de produção
npm run tokens           # Atualizar CSS tokens
npm run tokens:check     # Verificar sincronização
npm run db:migrate       # Rodar migrations
npm run db:studio        # Abrir Prisma Studio
npm run storybook        # Storybook design system
```
